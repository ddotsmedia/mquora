-- AlterTable
ALTER TABLE "Community" ADD COLUMN "parentId" TEXT;

-- CreateIndex
CREATE INDEX "Community_parentId_idx" ON "Community"("parentId");

-- AddForeignKey
ALTER TABLE "Community" ADD CONSTRAINT "Community_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Community"("id") ON DELETE SET NULL ON UPDATE CASCADE;
