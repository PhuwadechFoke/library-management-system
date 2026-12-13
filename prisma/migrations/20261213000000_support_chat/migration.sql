CREATE TYPE "SupportChatStatus" AS ENUM ('QUEUED', 'ASSIGNED', 'RESOLVED');

CREATE TABLE "ChatConversation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "assignedToId" TEXT,
    "status" "SupportChatStatus" NOT NULL DEFAULT 'QUEUED',
    "subject" TEXT NOT NULL DEFAULT 'สอบถามบรรณารักษ์',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    CONSTRAINT "ChatConversation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SupportChatMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" VARCHAR(2000) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SupportChatMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ChatConversation_status_createdAt_idx" ON "ChatConversation"("status", "createdAt");
CREATE INDEX "ChatConversation_assignedToId_status_updatedAt_idx" ON "ChatConversation"("assignedToId", "status", "updatedAt");
CREATE INDEX "ChatConversation_userId_status_idx" ON "ChatConversation"("userId", "status");
CREATE INDEX "SupportChatMessage_conversationId_createdAt_idx" ON "SupportChatMessage"("conversationId", "createdAt");
CREATE INDEX "SupportChatMessage_authorId_createdAt_idx" ON "SupportChatMessage"("authorId", "createdAt");

CREATE UNIQUE INDEX "ChatConversation_one_active_chat_per_user"
ON "ChatConversation"("userId") WHERE "status" IN ('QUEUED', 'ASSIGNED');

ALTER TABLE "ChatConversation" ADD CONSTRAINT "ChatConversation_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChatConversation" ADD CONSTRAINT "ChatConversation_assignedToId_fkey"
FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SupportChatMessage" ADD CONSTRAINT "SupportChatMessage_conversationId_fkey"
FOREIGN KEY ("conversationId") REFERENCES "ChatConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SupportChatMessage" ADD CONSTRAINT "SupportChatMessage_authorId_fkey"
FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
