ALTER TABLE "Order"
  ADD COLUMN "checkoutQuoteId" TEXT,
  ADD COLUMN "originalCurrency" TEXT,
  ADD COLUMN "transactionCurrency" TEXT,
  ADD COLUMN "originalSubtotal" DECIMAL(20,2),
  ADD COLUMN "convertedSubtotal" DECIMAL(20,2),
  ADD COLUMN "exchangeRate" DECIMAL(20,8),
  ADD COLUMN "exchangeRateProvider" TEXT,
  ADD COLUMN "exchangeRateTimestamp" TIMESTAMP(3),
  ADD COLUMN "shippingAmount" DECIMAL(20,2),
  ADD COLUMN "discountAmount" DECIMAL(20,2),
  ADD COLUMN "taxAmount" DECIMAL(20,2),
  ADD COLUMN "finalAmount" DECIMAL(20,2);

CREATE UNIQUE INDEX "Order_checkoutQuoteId_key" ON "Order"("checkoutQuoteId");

ALTER TABLE "OrderItem"
  ADD COLUMN "originalCurrency" TEXT,
  ADD COLUMN "transactionCurrency" TEXT,
  ADD COLUMN "originalUnitPrice" DECIMAL(20,2),
  ADD COLUMN "transactionUnitPrice" DECIMAL(20,2),
  ADD COLUMN "originalSubtotal" DECIMAL(20,2),
  ADD COLUMN "transactionSubtotal" DECIMAL(20,2);
