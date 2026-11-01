-- Whether the free-shipping offer was on when an item was added to the vault (existing items count as eligible)
ALTER TABLE "VaultItem" ADD COLUMN "freeShippingEligible" BOOLEAN NOT NULL DEFAULT true;
