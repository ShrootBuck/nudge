BEGIN;
ALTER TABLE "Problem" ADD COLUMN "generationQueuedAt" TIMESTAMP(3);

-- The old queue had a counter but no event timestamp. Preserve outstanding
-- requests and marks using the last recorded update as their initial FIFO date.
UPDATE "Problem" SET "generationQueuedAt" = "updatedAt"
WHERE "requestedCount" > 0 AND "runState" IN ('IDLE', 'FAILED', 'RUNNING')
  AND "reviewStatus" <> 'UNSOLVABLE' AND ("generationAttempts" < 3 OR "runState" = 'RUNNING');

-- Retain the first request time across votes, retries and catalog syncs.
-- The counter is also written by older app containers during a rolling deploy.
CREATE FUNCTION maintain_generation_queue() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW."reviewStatus" = 'INCORRECT'
      AND OLD."reviewStatus" <> 'INCORRECT' AND NEW."runState" <> 'RUNNING' THEN
    NEW."runState" := 'IDLE';
    NEW."generationAttempts" := 0;
    NEW."generationClaimId" := NULL;
    NEW."generationStartedAt" := NULL;
    NEW."lastGenerationError" := NULL;
  END IF;
  IF NEW."runState" = 'SUCCEEDED' THEN
    NEW."generationQueuedAt" := NULL;
  ELSIF NEW."generationQueuedAt" IS NULL AND NEW."requestedCount" > 0
      AND (TG_OP = 'INSERT' OR NEW."requestedCount" > OLD."requestedCount") THEN
    NEW."generationQueuedAt" := CURRENT_TIMESTAMP AT TIME ZONE 'UTC';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER maintain_generation_queue
BEFORE INSERT OR UPDATE OF "requestedCount", "runState", "reviewStatus" ON "Problem"
FOR EACH ROW EXECUTE FUNCTION maintain_generation_queue();

-- Confirmed incorrect answers from before the trigger also need a repair.
UPDATE "Problem" SET "runState" = 'IDLE', "generationAttempts" = 0, "generationClaimId" = NULL
WHERE "reviewStatus" = 'INCORRECT' AND "runState" = 'SUCCEEDED';
COMMIT;
