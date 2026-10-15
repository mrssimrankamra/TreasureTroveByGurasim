-- AlterTable
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'STANDARD';

-- CreateTable
CREATE TABLE IF NOT EXISTS "VaultItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "productId" TEXT,
    "variantId" TEXT,
    "variantName" TEXT,
    "name" TEXT NOT NULL,
    "image" TEXT,
    "quantity" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "mrp" INTEGER,
    "isGift" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'IN_VAULT',
    "deliveryOrderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VaultItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "VaultItem_sourceKey_key" ON "VaultItem"("sourceKey");
CREATE INDEX IF NOT EXISTS "VaultItem_userId_status_idx" ON "VaultItem"("userId", "status");
CREATE INDEX IF NOT EXISTS "VaultItem_deliveryOrderId_idx" ON "VaultItem"("deliveryOrderId");

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VaultItem_userId_fkey') THEN
    ALTER TABLE "VaultItem" ADD CONSTRAINT "VaultItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VaultItem_purchaseOrderId_fkey') THEN
    ALTER TABLE "VaultItem" ADD CONSTRAINT "VaultItem_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VaultItem_deliveryOrderId_fkey') THEN
    ALTER TABLE "VaultItem" ADD CONSTRAINT "VaultItem_deliveryOrderId_fkey" FOREIGN KEY ("deliveryOrderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
