-- CreateTable
CREATE TABLE IF NOT EXISTS "GiftOption" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "productId" TEXT,
    "name" TEXT,
    "description" TEXT,
    "images" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GiftOption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "GiftOption_offerId_idx" ON "GiftOption"("offerId");

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GiftOption_offerId_fkey') THEN
    ALTER TABLE "GiftOption" ADD CONSTRAINT "GiftOption_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "GiftOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
