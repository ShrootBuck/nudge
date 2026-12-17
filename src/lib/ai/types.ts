export type OutputSchema = {
  name: string;
  description: string;
  schema: Record<string, unknown>;
};

export type UserPromptInput =
  | string
  | Array<{
      type: "text" | "image_url";
      text?: string;
      image_url?: { url: string };
    }>;

export type StructuredResponse = {
  outputText: string;
  responseId: string;
  transcriptPath?: string;
  transcriptWarning?: string;
  displayName: string;
  resolvedModel: string | null;
  finishReason: string | null;
  nativeFinishReason: string | null;
  providerName: string | null;
  totalTokens: number | null;
};

export type GenerationProgress =
  | { type: "stage" | "warning"; message: string }
  | { type: "tool"; name: string }
  | { type: "tokens"; total: number };

export type GenerateOptions = {
  systemPrompt: string;
  userPrompt: UserPromptInput;
  outputSchema: OutputSchema;
  abortSignal?: AbortSignal;
  onProgress?: (event: GenerationProgress) => void;
};
