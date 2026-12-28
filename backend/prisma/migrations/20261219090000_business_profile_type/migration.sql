ALTER TABLE "BusinessProfile"
ADD COLUMN "businessType" TEXT;

ALTER TABLE "User"
ADD COLUMN "preferences" JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE "UserAddress"
ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "SellerProfile"
ADD COLUMN "artisanDetails" JSONB;

ALTER TABLE "Product"
ADD COLUMN "artisanStory" JSONB;
