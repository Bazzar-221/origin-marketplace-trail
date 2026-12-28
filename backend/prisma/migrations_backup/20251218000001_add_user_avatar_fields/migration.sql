-- Add avatar fields to User model
ALTER TABLE "User" ADD COLUMN "avatarUrl" TEXT;
ALTER TABLE "User" ADD COLUMN "avatarPublicId" TEXT;
