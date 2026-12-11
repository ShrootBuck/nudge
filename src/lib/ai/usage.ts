import type { Prisma } from "@prisma/client";
import type { StructuredResponse } from "./types";

export async function recordGenerationUsage({
  problemId,
  response,
  client,
}: {
  problemId: string;
  response: StructuredResponse;
  client: Prisma.TransactionClient;
}) {
  const data = {
    problemId,
    providerName: response.providerName ?? "Unknown",
    model: response.resolvedModel,
    totalTokens: response.totalTokens,
  };
  await client.aiGenerationUsage.upsert({
    where: { responseId: response.responseId },
    create: { ...data, responseId: response.responseId },
    update: data,
  });
}
