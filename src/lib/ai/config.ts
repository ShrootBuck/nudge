import { readFile } from "node:fs/promises";
import { z } from "zod";

const configSchema = z
  .object({
    model: z
      .string()
      .trim()
      .refine(
        (value) => {
          const separator = value.indexOf("/");
          return separator > 0 && separator < value.length - 1;
        },
        { message: "model must use the provider/model format" },
      ),
    variant: z.string().trim().min(1).optional(),
    display: z
      .object({
        model: z.string().trim().min(1),
        reasoning: z.string().trim().min(1).optional(),
      })
      .strict(),
  })
  .strict();

export function parseOpenCodeGenerationConfig(rawConfig: unknown) {
  const parsedConfig = configSchema.parse(rawConfig);
  const modelSeparator = parsedConfig.model.indexOf("/");
  const reasoningDisplayName =
    parsedConfig.display.reasoning ?? parsedConfig.variant ?? null;

  return {
    model: parsedConfig.model,
    providerId: parsedConfig.model.slice(0, modelSeparator),
    modelId: parsedConfig.model.slice(modelSeparator + 1),
    variant: parsedConfig.variant ?? null,
    displayName: reasoningDisplayName
      ? `${parsedConfig.display.model} (${reasoningDisplayName})`
      : parsedConfig.display.model,
  } as const;
}

export type OpenCodeGenerationConfig = ReturnType<
  typeof parseOpenCodeGenerationConfig
>;

export async function loadOpenCodeGenerationConfig() {
  const path = new URL("../../../nudge.config.json", import.meta.url);
  try {
    const rawConfig: unknown = JSON.parse(await readFile(path, "utf8"));
    return parseOpenCodeGenerationConfig(rawConfig);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(
        "Missing nudge.config.json. Run cp nudge.config.example.json nudge.config.json from the repo root, then configure your model.",
      );
    }
    throw new Error(`Could not load nudge.config.json: ${String(error)}`);
  }
}
