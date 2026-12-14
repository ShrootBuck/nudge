import { z } from "zod";
import { MAX_CONTEST_ID, PROBLEM_INDEX_PATTERN } from "./codeforces-problem";
import { fetchWithTimeout, readResponseTextWithLimit } from "./http";

const textWithoutNul = z
  .string()
  .trim()
  .min(1)
  .refine((text) => !text.includes("\0"));
const codeforcesProblemSchema = z.object({
  contestId: z.number().int().positive().max(MAX_CONTEST_ID),
  index: z.string().trim().toUpperCase().regex(PROBLEM_INDEX_PATTERN),
  name: textWithoutNul.pipe(z.string().max(500)),
  type: z.literal("PROGRAMMING"),
  rating: z.number().int().min(0).max(10_000).optional(),
  tags: z
    .array(textWithoutNul.pipe(z.string().max(100)))
    .max(50)
    .transform((tags) => Array.from(new Set(tags)).sort()),
});

const codeforcesResponseSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("OK"),
    result: z.object({ problems: z.array(z.unknown()).max(100_000) }),
  }),
  z.object({ status: z.literal("FAILED"), comment: z.string().optional() }),
]);

export type CodeforcesProblem = z.infer<typeof codeforcesProblemSchema>;

export function parseCodeforcesProblemset(value: unknown) {
  const response = codeforcesResponseSchema.parse(value);
  if (response.status === "FAILED") {
    throw new Error(
      `Codeforces API failed: ${response.comment?.slice(0, 500) ?? "unknown error"}`,
    );
  }

  const uniqueProblems = new Map<string, CodeforcesProblem>();
  let skipped = 0;
  let duplicates = 0;
  for (const candidate of response.result.problems) {
    const parsed = codeforcesProblemSchema.safeParse(candidate);
    if (!parsed.success) {
      skipped++;
      continue;
    }
    const key = `${parsed.data.contestId}/${parsed.data.index}`;
    if (uniqueProblems.has(key)) duplicates++;
    uniqueProblems.set(key, parsed.data);
  }

  if (uniqueProblems.size === 0) {
    throw new Error(
      `Codeforces returned no usable problems (${skipped} skipped); refusing to report a successful sync`,
    );
  }

  return { problems: [...uniqueProblems.values()], skipped, duplicates };
}

function requestCodeforces(path: string) {
  return fetchWithTimeout(`https://codeforces.com/api/${path}`, {
    timeoutMs: 20_000,
    redirect: "error",
    headers: {
      "User-Agent":
        "nudge-bot/1.0 (+https://nudge.wiki; contact@zaydkrunz.com)",
    },
  });
}

async function fetchCodeforcesJson(path: string, label: string) {
  return readCodeforcesJson(await requestCodeforces(path), label);
}

async function readCodeforcesJson(response: Response, label: string) {
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(
      `Codeforces API returned ${response.status} ${response.statusText}`,
    );
  }
  const text = await readResponseTextWithLimit(
    response,
    32 * 1024 * 1024,
    label,
  );
  return JSON.parse(text) as unknown;
}

export async function fetchCodeforcesProblemset() {
  return parseCodeforcesProblemset(
    await fetchCodeforcesJson(
      "problemset.problems?lang=en",
      "Codeforces problemset response",
    ),
  );
}

const codeforcesContestSchema = z.object({
  phase: z.string().optional(),
  id: z.number().int().positive().max(MAX_CONTEST_ID),
  name: textWithoutNul.pipe(z.string().max(500)),
  startTimeSeconds: z.number().int().positive().optional(),
});

const codeforcesContestListSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("OK"),
    result: z.array(z.unknown()).max(100_000),
  }),
  z.object({ status: z.literal("FAILED"), comment: z.string().optional() }),
]);

export type CodeforcesContest = {
  id: number;
  name: string;
  startTime: Date | null;
};

export function parseCodeforcesContestList(value: unknown) {
  const response = codeforcesContestListSchema.parse(value);
  if (response.status === "FAILED") {
    throw new Error(
      `Codeforces API failed: ${response.comment?.slice(0, 500) ?? "unknown error"}`,
    );
  }

  const contests = new Map<number, CodeforcesContest>();
  const finished = new Set<number>();
  let skipped = 0;
  for (const candidate of response.result) {
    const parsed = codeforcesContestSchema.safeParse(candidate);
    if (!parsed.success) {
      skipped++;
      continue;
    }
    if (parsed.data.phase === "FINISHED") finished.add(parsed.data.id);
    contests.set(parsed.data.id, {
      id: parsed.data.id,
      name: parsed.data.name,
      startTime:
        parsed.data.startTimeSeconds === undefined
          ? null
          : new Date(parsed.data.startTimeSeconds * 1000),
    });
  }

  if (contests.size === 0) {
    throw new Error(
      `Codeforces returned no usable contests (${skipped} skipped); refusing to report a successful sync`,
    );
  }

  return { contests: [...contests.values()], skipped, finished };
}

export async function fetchCodeforcesContests() {
  return parseCodeforcesContestList(
    await fetchCodeforcesJson(
      "contest.list?gym=false&lang=en",
      "Codeforces contest list response",
    ),
  );
}

// Standings for public non-gym rounds require the bare contestId, even for
// anonymous requests. The rows can be large. Keep only the problem list.
export function parseContestProblems(value: unknown, contestId: number) {
  const { result } = z
    .object({
      status: z.literal("OK"),
      result: z.object({
        contest: z.object({
          id: z.literal(contestId),
          phase: z.literal("FINISHED"),
        }),
        problems: z
          .array(
            z.union([
              codeforcesProblemSchema,
              z.object({ type: z.literal("QUESTION") }),
            ]),
          )
          .min(1)
          .max(500),
      }),
    })
    .parse(value);
  const indexes = new Set<string>();
  // VK Cup quizzes are not programming tasks. Keep programming entries
  // from mixed rounds and mark quiz-only rounds as successfully scanned.
  const programming = result.problems.filter((p) => p.type === "PROGRAMMING");
  for (const problem of programming) {
    if (problem.contestId !== contestId || indexes.has(problem.index)) {
      throw new Error(`Inconsistent standings for contest ${contestId}`);
    }
    indexes.add(problem.index);
  }
  return programming;
}

export async function fetchContestProblems(contestId: number) {
  const response = await requestCodeforces(
    `contest.standings?contestId=${contestId}`,
  );
  return readContestProblems(response, contestId);
}

export async function readContestProblems(
  response: Response,
  contestId: number,
) {
  const label = "Codeforces standings response";
  if (response.status === 400) {
    const text = await readResponseTextWithLimit(response, 8192, label);
    const error = z.object({
      status: z.literal("FAILED"),
      comment: z.literal(`contestId: Contest with id ${contestId} not found`),
    });
    if (error.safeParse(JSON.parse(text)).success) return null;
    throw new Error(`Codeforces API returned 400: ${text.slice(0, 200)}`);
  }
  return parseContestProblems(
    await readCodeforcesJson(response, label),
    contestId,
  );
}
