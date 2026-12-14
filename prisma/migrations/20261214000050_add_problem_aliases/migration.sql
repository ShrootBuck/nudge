-- AlterTable
ALTER TABLE "Contest" ADD COLUMN     "aliasesCheckedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ProblemAlias" (
    "contestId" INTEGER NOT NULL,
    "index" TEXT NOT NULL,
    "problemId" TEXT NOT NULL,

    CONSTRAINT "ProblemAlias_pkey" PRIMARY KEY ("contestId","index")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProblemAlias_problemId_contestId_key" ON "ProblemAlias"("problemId", "contestId");

-- AddForeignKey
ALTER TABLE "ProblemAlias" ADD CONSTRAINT "ProblemAlias_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "Problem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
