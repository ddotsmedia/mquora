-- Reports can be assigned to a staff member.
ALTER TABLE "Report" ADD COLUMN "assignedToId" TEXT;
CREATE INDEX "Report_assignedToId_idx" ON "Report"("assignedToId");
ALTER TABLE "Report" ADD CONSTRAINT "Report_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
