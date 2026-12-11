/*
  Warnings:

  - You are about to drop the column `requestedCount` on the `Problem` table. All the data in the column will be lost.

*/
-- Deploy only after all app instances ignore the counter.
BEGIN;
DROP TRIGGER maintain_generation_queue ON "Problem";

-- Only published answers can be queued for regeneration. Discard timestamps
-- left by public requests without disturbing pending admin work or claims.
UPDATE "Problem" p SET "generationQueuedAt" = NULL
WHERE p."generationQueuedAt" IS NOT NULL
  AND NOT EXISTS (SELECT FROM "Editorial" e WHERE e."problemId" = p.id)
  AND NOT EXISTS (SELECT FROM "Solution" s WHERE s."problemId" = p.id);

ALTER TABLE "Problem" DROP COLUMN "requestedCount";

-- Keep confirmed repairs runnable and clear the admin queue on success.
CREATE OR REPLACE FUNCTION maintain_generation_queue() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."reviewStatus" = 'INCORRECT' AND OLD."reviewStatus" <> 'INCORRECT'
      AND NEW."runState" <> 'RUNNING' THEN
    NEW."runState" := 'IDLE';
    NEW."generationAttempts" := 0;
    NEW."generationClaimId" := NULL;
    NEW."generationStartedAt" := NULL;
    NEW."lastGenerationError" := NULL;
  END IF;
  IF NEW."runState" = 'SUCCEEDED' THEN
    NEW."generationQueuedAt" := NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER maintain_generation_queue
BEFORE UPDATE OF "runState", "reviewStatus" ON "Problem"
FOR EACH ROW EXECUTE FUNCTION maintain_generation_queue();
COMMIT;
