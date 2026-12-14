/*
  Warnings:

  - You are about to drop the column `aliasesCheckedAt` on the `Contest` table. All the data in the column will be lost.
  - You are about to drop the `ProblemAlias` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "ProblemAlias" DROP CONSTRAINT "ProblemAlias_problemId_fkey";

-- AlterTable
ALTER TABLE "Contest" DROP COLUMN "aliasesCheckedAt";

-- DropTable
DROP TABLE "ProblemAlias";
