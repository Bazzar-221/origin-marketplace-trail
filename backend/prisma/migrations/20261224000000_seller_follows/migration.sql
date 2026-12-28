CREATE TABLE "SellerFollow" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerFollow_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SellerFollow_userId_sellerProfileId_key" ON "SellerFollow"("userId", "sellerProfileId");
CREATE INDEX "SellerFollow_sellerProfileId_createdAt_idx" ON "SellerFollow"("sellerProfileId", "createdAt");
CREATE INDEX "SellerFollow_userId_createdAt_idx" ON "SellerFollow"("userId", "createdAt");

ALTER TABLE "SellerFollow" ADD CONSTRAINT "SellerFollow_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SellerFollow" ADD CONSTRAINT "SellerFollow_sellerProfileId_fkey"
FOREIGN KEY ("sellerProfileId") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
