-- DropIndex
DROP INDEX "AiGenerationUsage_grantDate_providerName_idx";

-- AlterTable
ALTER TABLE "AiGenerationUsage" ALTER COLUMN "grantDate" DROP NOT NULL;
