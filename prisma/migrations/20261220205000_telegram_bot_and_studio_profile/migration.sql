-- AlterTable
ALTER TABLE "Admin" ADD COLUMN     "studioName" TEXT,
ADD COLUMN     "studioPhone" TEXT,
ADD COLUMN     "studioAddress" TEXT,
ADD COLUMN     "studioHours" TEXT,
ADD COLUMN     "studioLat" DOUBLE PRECISION,
ADD COLUMN     "studioLng" DOUBLE PRECISION,
ADD COLUMN     "studioAbout" TEXT,
ADD COLUMN     "telegramBotToken" TEXT,
ADD COLUMN     "telegramBotUsername" TEXT,
ADD COLUMN     "telegramWebhookSecret" TEXT;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "telegramChatId" TEXT,
ADD COLUMN     "telegramUsername" TEXT;

-- AlterTable
ALTER TABLE "SmsLog" ADD COLUMN     "channel" TEXT NOT NULL DEFAULT 'auto';

-- CreateIndex
CREATE INDEX "Client_adminId_telegramChatId_idx" ON "Client"("adminId", "telegramChatId");
