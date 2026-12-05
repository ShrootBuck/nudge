import { z } from "zod";
import type { OutputSchema } from "../ai";
import { markdownTextPattern } from "../markdown-text";
import { isEmptyCppSolution, parseSolutionContent } from "../problem-solution";

const MAX_HINT_LENGTH = 10_000;
const MAX_HINT_TITLE_LENGTH = 80;
const MAX_EDITORIAL_LENGTH = 100_000;
const MAX_SOLUTION_LENGTH = 200_000;
const MAX_REASON_LENGTH = 2_000;
const MAX_SEO_DESCRIPTION_LENGTH = 160;

// Check the original string before trimming so the model can correct bad output.
const generatedTextSchema = z.string().regex(new RegExp(markdownTextPattern), {
  message:
    "Remove control characters, including NUL (U+0000). Tabs and line breaks are allowed.",
});

const hintSchema = z.object({
  order: z.number().int().min(1),
  // Optional so a recovered plain-string hint still validates; the UI then
  // falls back to a positional label.
  title: generatedTextSchema
    .trim()
    .min(1)
    .max(MAX_HINT_TITLE_LENGTH)
    .optional(),
  content: generatedTextSchema.trim().min(1).max(MAX_HINT_LENGTH),
});

export const contentSchema = z.object({
  status: z.literal("success"),
  reason: z.null(),
  // Older workers and saved transcripts can complete without this field.
  seoDescription: generatedTextSchema
    .transform((text) => text.trim().replace(/\s+/gu, " "))
    .pipe(z.string().min(1).max(MAX_SEO_DESCRIPTION_LENGTH))
    .optional(),
  hints: z.preprocess(
    // OpenCode can accept string hints despite the requested object schema.
    // Only recover an unambiguous ordered string list; validate it normally.
    (value) =>
      Array.isArray(value) && value.every((hint) => typeof hint === "string")
        ? value.map((content, index) => ({ order: index + 1, content }))
        : value,
    z.array(hintSchema).min(1),
  ),
  editorial: generatedTextSchema.trim().min(1).max(MAX_EDITORIAL_LENGTH),
  solution: generatedTextSchema
    .trim()
    .min(1)
    .max(MAX_SOLUTION_LENGTH)
    .transform((solution, context) => {
      const parsed = parseSolutionContent(solution);
      if (parsed.kind !== "code" || !parsed.code.trim()) {
        context.addIssue({
          code: "custom",
          message:
            "Provide the complete submission in one language-tagged code fence.",
        });
        return z.NEVER;
      }
      if (parsed.language !== "cpp") return solution;
      if (isEmptyCppSolution(parsed.code)) {
        context.addIssue({
          code: "custom",
          message:
            "The C++ solution contains only starter code. Implement the editorial's algorithm and produce the required output.",
        });
        return z.NEVER;
      }
      // Keep the existing raw representation for C++ and its legacy aliases.
      return parsed.code.trim();
    }),
});

const unsolvableContentSchema = z.object({
  status: z.literal("unsolvable"),
  seoDescription: z.null().optional(),
  reason: generatedTextSchema.trim().min(1).max(MAX_REASON_LENGTH),
  hints: z.null(),
  editorial: z.null(),
  solution: z.null(),
});

// Repair presentation/metadata only; never invent missing learning content.
function normalizeResult(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const result = { ...value } as Record<string, unknown>;
  // Some tool adapters serialize nested arguments a second time.
  if (typeof result.hints === "string") {
    try {
      const hints: unknown = JSON.parse(result.hints);
      if (Array.isArray(hints) || hints === null) result.hints = hints;
    } catch {
      // Leave malformed JSON for the normal field validation error.
    }
  }
  if (typeof result.status === "string")
    result.status = result.status.trim().toLowerCase();
  const hasContent =
    Array.isArray(result.hints) &&
    result.hints.length > 0 &&
    typeof result.editorial === "string" &&
    result.editorial.trim() &&
    typeof result.solution === "string" &&
    result.solution.trim();
  if (hasContent) result.status = "success";
  if (result.status === "success") {
    result.reason = null;
    if (Array.isArray(result.hints)) {
      const hints = result.hints.map((hint) =>
        typeof hint === "string" ? { content: hint } : hint,
      );
      // Preserve explicit ordering when it is unambiguous, otherwise use array order.
      const order = (hint: unknown): number =>
        hint && typeof hint === "object" && "order" in hint
          ? Number(hint.order)
          : Number.NaN;
      if (
        hints.every(
          (hint) => Number.isInteger(order(hint)) && order(hint) > 0,
        ) &&
        new Set(hints.map(order)).size === hints.length
      )
        hints.sort((a, b) => order(a) - order(b));
      result.hints = hints.map((hint, index) =>
        hint && typeof hint === "object" && !Array.isArray(hint)
          ? { ...hint, order: index + 1 }
          : hint,
      );
    }
  } else if (result.status === "unsolvable") {
    for (const field of ["hints", "editorial", "solution"])
      if (
        result[field] == null ||
        result[field] === "null" ||
        result[field] === ""
      )
        result[field] = null;
  }
  return result;
}

export const problemResultSchema = z.preprocess(
  normalizeResult,
  z.discriminatedUnion("status", [contentSchema, unsolvableContentSchema]),
);

export type ParsedContent = z.infer<typeof contentSchema>;
export type ParsedProblemResult = z.infer<typeof problemResultSchema>;

export const problemOutputSchema: OutputSchema = {
  name: "problem_response",
  description:
    "Submit the generated content for the problem, or report if it is unsolvable.",
  schema: {
    type: "object",
    properties: {
      status: {
        type: "string",
        enum: ["success", "unsolvable"],
        description:
          "Set to 'success' when the retrieved statement defines a solvable programming problem. Set to 'unsolvable' only if the statement is fundamentally incomplete, contradictory, remains inaccessible after retrieval attempts, or depends on an inaccessible required resource. PDF format or a missing editorial alone is not a blocker.",
      },
      reason: {
        anyOf: [
          {
            type: "string",
            pattern: markdownTextPattern,
            minLength: 1,
            maxLength: MAX_REASON_LENGTH,
          },
          { type: "null" },
        ],
        description:
          "If status is 'unsolvable', provide a detailed failure message to show users. Name the concrete statement/resource blocker and any relevant source lookup/access status, such as missing official tutorial, 403/Cloudflare challenge, 404, or unavailable accepted submissions. Otherwise null.",
      },
      seoDescription: {
        anyOf: [
          {
            type: "string",
            pattern: markdownTextPattern,
            minLength: 1,
            maxLength: MAX_SEO_DESCRIPTION_LENGTH,
          },
          { type: "null" },
        ],
        description:
          "A spoiler-free SEO meta description for the search result, grounded in the specific problem statement. Null when unsolvable.",
      },
      hints: {
        anyOf: [
          {
            type: "array",
            minItems: 5,
            maxItems: 10,
            description:
              "5 to 10 progressive hints, each building on the last. The count matches how many distinct ideas the solution needs.",
            items: {
              type: "object",
              properties: {
                order: {
                  type: "integer",
                  minimum: 1,
                  maximum: 10,
                  description: "Hint number, starting at 1.",
                },
                title: {
                  type: "string",
                  pattern: markdownTextPattern,
                  minLength: 1,
                  maxLength: MAX_HINT_TITLE_LENGTH,
                  description:
                    "Short plain-text label shown while the hint is still collapsed. Signals what the hint is about without giving away its answer.",
                },
                content: {
                  type: "string",
                  pattern: markdownTextPattern,
                  minLength: 1,
                  maxLength: MAX_HINT_LENGTH,
                  description: "Markdown hint text.",
                },
              },
              required: ["order", "title", "content"],
              additionalProperties: false,
            },
          },
          { type: "null" },
        ],
        description:
          "If status is 'success', provide 5 to 10 progressive hints. Otherwise null.",
      },
      editorial: {
        anyOf: [
          {
            type: "string",
            pattern: markdownTextPattern,
            minLength: 1,
            maxLength: MAX_EDITORIAL_LENGTH,
          },
          { type: "null" },
        ],
        description:
          "If status is 'success', a Markdown editorial explaining the solution in Nudge's own voice, organized with ## and ### section headers (no top-level # title), with no links, citations, or source/research notes. Otherwise null.",
      },
      solution: {
        anyOf: [
          {
            type: "string",
            pattern: markdownTextPattern,
            minLength: 1,
            maxLength: MAX_SOLUTION_LENGTH,
          },
          { type: "null" },
        ],
        description:
          "If status is 'success', a complete submission inside one Markdown fence tagged with its language. Prefer cpp whenever allowed. Use the required language for restricted problems or text for a literal submission. For scored tasks, supply a feasible baseline. Otherwise null.",
      },
    },
    required: [
      "status",
      "reason",
      "seoDescription",
      "hints",
      "editorial",
      "solution",
    ],
    additionalProperties: false,
  },
};
