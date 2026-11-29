-- Nullable so app versions that do not write titles keep working during a rolling deploy.
ALTER TABLE "Hint" ADD COLUMN "title" TEXT;

-- Backfill existing hints with the positional labels the UI used before titles existed:
-- the first hint is always the gentle nudge, the last is always the key insight, and
-- hints in between spread evenly across the intermediate labels (matches hintLabel()).
UPDATE "Hint" AS h
SET "title" = CASE
  WHEN ranked.position = 0 THEN 'A gentle nudge'
  WHEN ranked.position = ranked.total - 1 THEN 'The key insight'
  WHEN ranked.total = 3 THEN 'On the right track'
  ELSE (ARRAY['Getting warmer', 'On the right track', 'Almost there'])[
    ROUND((ranked.position - 1)::numeric * 2 / (ranked.total - 3))::int + 1
  ]
END
FROM (
  SELECT
    "id",
    ROW_NUMBER() OVER (PARTITION BY "problemId" ORDER BY "order") - 1 AS position,
    COUNT(*) OVER (PARTITION BY "problemId") AS total
  FROM "Hint"
) AS ranked
WHERE h."id" = ranked."id" AND h."title" IS NULL;
