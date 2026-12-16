-- AlterTable
ALTER TABLE "Admin" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lastSeenAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "UserErrorLog" (
    "id" SERIAL NOT NULL,
    "adminId" INTEGER,
    "login" TEXT,
    "path" TEXT,
    "method" TEXT,
    "status" INTEGER,
    "message" TEXT NOT NULL,
    "details" TEXT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserErrorLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserErrorLog_createdAt_idx" ON "UserErrorLog"("createdAt");

-- CreateIndex
CREATE INDEX "UserErrorLog_resolved_idx" ON "UserErrorLog"("resolved");

-- CreateIndex
CREATE INDEX "UserErrorLog_adminId_idx" ON "UserErrorLog"("adminId");

-- AddForeignKey
ALTER TABLE "UserErrorLog" ADD CONSTRAINT "UserErrorLog_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
