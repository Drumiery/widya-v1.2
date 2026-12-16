-- Add originalTransactionItemId column to TransactionItem for refund tracking
ALTER TABLE "TransactionItem" ADD COLUMN "originalTransactionItemId" TEXT;

-- Add foreign key constraint for self-referential relation
ALTER TABLE "TransactionItem" ADD CONSTRAINT "TransactionItem_originalTransactionItemId_fkey" 
  FOREIGN KEY ("originalTransactionItemId") REFERENCES "TransactionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Add index for faster lookups
CREATE INDEX "TransactionItem_tenantId_originalTransactionItemId_idx" ON "TransactionItem"("tenantId", "originalTransactionItemId");
