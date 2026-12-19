-- DropIndex
DROP INDEX "Account_name_key";

-- DropIndex
DROP INDEX "Account_paymentMethod_key";

-- DropIndex
DROP INDEX "Booking_startAt_endAt_idx";

-- DropIndex
DROP INDEX "Booking_status_idx";

-- DropIndex
DROP INDEX "Category_name_kind_key";

-- DropIndex
DROP INDEX "Client_lastName_firstName_idx";

-- DropIndex
DROP INDEX "Client_phone_key";

-- DropIndex
DROP INDEX "Payment_paidAt_idx";

-- DropIndex
DROP INDEX "Service_name_key";

-- DropIndex
DROP INDEX "Transaction_occurredAt_idx";

-- AlterTable: add nullable adminId first so existing rows can be backfilled
ALTER TABLE "Account" ADD COLUMN "adminId" INTEGER;
ALTER TABLE "Booking" ADD COLUMN "adminId" INTEGER;
ALTER TABLE "Category" ADD COLUMN "adminId" INTEGER;
ALTER TABLE "Client" ADD COLUMN "adminId" INTEGER;
ALTER TABLE "Payment" ADD COLUMN "adminId" INTEGER;
ALTER TABLE "Service" ADD COLUMN "adminId" INTEGER;
ALTER TABLE "SmsLog" ADD COLUMN "adminId" INTEGER;
ALTER TABLE "Transaction" ADD COLUMN "adminId" INTEGER;

-- Backfill existing rows to the primary admin (if any rows exist)
DO $$
DECLARE
  first_admin_id INTEGER;
BEGIN
  SELECT "id" INTO first_admin_id
  FROM "Admin"
  ORDER BY CASE WHEN "role" = 'SUPERADMIN' THEN 0 ELSE 1 END, "id" ASC
  LIMIT 1;

  IF first_admin_id IS NOT NULL THEN
    UPDATE "Account" SET "adminId" = first_admin_id WHERE "adminId" IS NULL;
    UPDATE "Booking" SET "adminId" = first_admin_id WHERE "adminId" IS NULL;
    UPDATE "Category" SET "adminId" = first_admin_id WHERE "adminId" IS NULL;
    UPDATE "Client" SET "adminId" = first_admin_id WHERE "adminId" IS NULL;
    UPDATE "Payment" SET "adminId" = first_admin_id WHERE "adminId" IS NULL;
    UPDATE "Service" SET "adminId" = first_admin_id WHERE "adminId" IS NULL;
    UPDATE "SmsLog" SET "adminId" = first_admin_id WHERE "adminId" IS NULL;
    UPDATE "Transaction" SET "adminId" = first_admin_id WHERE "adminId" IS NULL;
  END IF;
END $$;

-- AlterTable: enforce NOT NULL
ALTER TABLE "Account" ALTER COLUMN "adminId" SET NOT NULL;
ALTER TABLE "Booking" ALTER COLUMN "adminId" SET NOT NULL;
ALTER TABLE "Category" ALTER COLUMN "adminId" SET NOT NULL;
ALTER TABLE "Client" ALTER COLUMN "adminId" SET NOT NULL;
ALTER TABLE "Payment" ALTER COLUMN "adminId" SET NOT NULL;
ALTER TABLE "Service" ALTER COLUMN "adminId" SET NOT NULL;
ALTER TABLE "SmsLog" ALTER COLUMN "adminId" SET NOT NULL;
ALTER TABLE "Transaction" ALTER COLUMN "adminId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Account_adminId_idx" ON "Account"("adminId");
CREATE UNIQUE INDEX "Account_adminId_name_key" ON "Account"("adminId", "name");
CREATE UNIQUE INDEX "Account_adminId_paymentMethod_key" ON "Account"("adminId", "paymentMethod");
CREATE INDEX "Booking_adminId_startAt_endAt_idx" ON "Booking"("adminId", "startAt", "endAt");
CREATE INDEX "Booking_adminId_status_idx" ON "Booking"("adminId", "status");
CREATE INDEX "Category_adminId_idx" ON "Category"("adminId");
CREATE UNIQUE INDEX "Category_adminId_name_kind_key" ON "Category"("adminId", "name", "kind");
CREATE INDEX "Client_adminId_lastName_firstName_idx" ON "Client"("adminId", "lastName", "firstName");
CREATE UNIQUE INDEX "Client_adminId_phone_key" ON "Client"("adminId", "phone");
CREATE INDEX "Payment_adminId_paidAt_idx" ON "Payment"("adminId", "paidAt");
CREATE INDEX "Service_adminId_idx" ON "Service"("adminId");
CREATE UNIQUE INDEX "Service_adminId_name_key" ON "Service"("adminId", "name");
CREATE INDEX "SmsLog_adminId_id_idx" ON "SmsLog"("adminId", "id");
CREATE INDEX "Transaction_adminId_occurredAt_idx" ON "Transaction"("adminId", "occurredAt");

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Service" ADD CONSTRAINT "Service_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SmsLog" ADD CONSTRAINT "SmsLog_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Account" ADD CONSTRAINT "Account_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Category" ADD CONSTRAINT "Category_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
