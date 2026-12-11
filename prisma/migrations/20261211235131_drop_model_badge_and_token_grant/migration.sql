/*
  Warnings:

  - You are about to drop the column `grantDate` on the `AiGenerationUsage` table. All the data in the column will be lost.
  - You are about to drop the `SiteState` table. If the table is not empty, all the data it contains will be lost.

*/
-- Deploy after all containers have stopped writing badge and grant data.
BEGIN;
ALTER TABLE "AiGenerationUsage" DROP COLUMN "grantDate";
DROP TABLE "SiteState";
COMMIT;
