-- CreateEnum
CREATE TYPE "ExerciseType" AS ENUM ('breathing', 'sensory', 'mindfulness', 'grounding');

-- CreateEnum
CREATE TYPE "StepType" AS ENUM ('lesson', 'exercise', 'reflection', 'challenge', 'assessment');

-- CreateEnum
CREATE TYPE "ShareType" AS ENUM ('achievement', 'quote', 'exercise_completion', 'program_milestone', 'custom_message');

-- CreateEnum
CREATE TYPE "InsightType" AS ENUM ('weekly_summary', 'pattern_recognition', 'progress_analysis', 'recommendation', 'trigger_analysis', 'improvement_suggestion');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "displayName" TEXT,
    "region" TEXT,
    "timezone" TEXT,
    "consentFlags" JSONB,
    "preferences" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PanicSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "duration" INTEGER,
    "peakIntensity" INTEGER,
    "triggerTags" TEXT[],
    "location" TEXT,
    "notes" TEXT,
    "audioUrl" TEXT,
    "transcript" TEXT,
    "aiSummary" TEXT,
    "contextExtracted" JSONB,

    CONSTRAINT "PanicSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContextCard" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sessionId" TEXT,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),

    CONSTRAINT "ContextCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyQuestion" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "DailyQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyResponse" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "response" TEXT NOT NULL,
    "moodRating" INTEGER,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GeneratedQuote" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "responseId" TEXT NOT NULL,
    "quote" TEXT NOT NULL,
    "source" TEXT,
    "relevance" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "viewedAt" TIMESTAMP(3),
    "isLiked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "GeneratedQuote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Exercise" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" "ExerciseType" NOT NULL,
    "duration" INTEGER,
    "instructions" JSONB NOT NULL,
    "difficultyLevel" INTEGER NOT NULL,
    "tags" TEXT[],
    "audioUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "duration" INTEGER,
    "effectivenessRating" INTEGER,
    "notes" TEXT,
    "moodBefore" INTEGER,
    "moodAfter" INTEGER,

    CONSTRAINT "ExerciseSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KnowledgeArticle" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "summary" TEXT,
    "category" TEXT NOT NULL,
    "tags" TEXT[],
    "readTime" INTEGER,
    "difficulty" INTEGER NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KnowledgeArticle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserKnowledgeProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "progress" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "UserKnowledgeProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Program" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "totalDays" INTEGER NOT NULL DEFAULT 33,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Program_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramStep" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" "StepType" NOT NULL,
    "content" JSONB NOT NULL,
    "estimatedTime" INTEGER,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ProgramStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserProgramProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "stepId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "data" JSONB,
    "rating" INTEGER,
    "notes" TEXT,

    CONSTRAINT "UserProgramProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportConnection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "displayName" TEXT,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),

    CONSTRAINT "SupportConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SharedContent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sharedWithId" TEXT,
    "type" "ShareType" NOT NULL,
    "title" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "isPrivate" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "viewedAt" TIMESTAMP(3),

    CONSTRAINT "SharedContent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Insight" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "InsightType" NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "data" JSONB,
    "confidence" DOUBLE PRECISION,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "isDismissed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" TIMESTAMP(3),

    CONSTRAINT "Insight_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "PanicSession_userId_startedAt_idx" ON "PanicSession"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "ContextCard_userId_category_isActive_idx" ON "ContextCard"("userId", "category", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "DailyQuestion_orderIndex_isActive_key" ON "DailyQuestion"("orderIndex", "isActive");

-- CreateIndex
CREATE INDEX "DailyResponse_userId_timestamp_idx" ON "DailyResponse"("userId", "timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "DailyResponse_userId_questionId_timestamp_key" ON "DailyResponse"("userId", "questionId", "timestamp" DESC);

-- CreateIndex
CREATE INDEX "GeneratedQuote_userId_createdAt_idx" ON "GeneratedQuote"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Exercise_type_isActive_idx" ON "Exercise"("type", "isActive");

-- CreateIndex
CREATE INDEX "ExerciseSession_userId_startedAt_idx" ON "ExerciseSession"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "KnowledgeArticle_category_isPublished_idx" ON "KnowledgeArticle"("category", "isPublished");

-- CreateIndex
CREATE INDEX "UserKnowledgeProgress_userId_completedAt_idx" ON "UserKnowledgeProgress"("userId", "completedAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserKnowledgeProgress_userId_articleId_key" ON "UserKnowledgeProgress"("userId", "articleId");

-- CreateIndex
CREATE UNIQUE INDEX "Program_name_key" ON "Program"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramStep_programId_dayNumber_key" ON "ProgramStep"("programId", "dayNumber");

-- CreateIndex
CREATE INDEX "UserProgramProgress_userId_programId_completedAt_idx" ON "UserProgramProgress"("userId", "programId", "completedAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserProgramProgress_userId_stepId_key" ON "UserProgramProgress"("userId", "stepId");

-- CreateIndex
CREATE INDEX "SupportConnection_email_status_idx" ON "SupportConnection"("email", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SupportConnection_userId_email_key" ON "SupportConnection"("userId", "email");

-- CreateIndex
CREATE INDEX "SharedContent_userId_createdAt_idx" ON "SharedContent"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "SharedContent_sharedWithId_viewedAt_idx" ON "SharedContent"("sharedWithId", "viewedAt");

-- CreateIndex
CREATE INDEX "Insight_userId_type_createdAt_idx" ON "Insight"("userId", "type", "createdAt");

-- CreateIndex
CREATE INDEX "Insight_userId_isRead_priority_idx" ON "Insight"("userId", "isRead", "priority");

-- AddForeignKey
ALTER TABLE "PanicSession" ADD CONSTRAINT "PanicSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContextCard" ADD CONSTRAINT "ContextCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContextCard" ADD CONSTRAINT "ContextCard_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "PanicSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyResponse" ADD CONSTRAINT "DailyResponse_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyResponse" ADD CONSTRAINT "DailyResponse_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "DailyQuestion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeneratedQuote" ADD CONSTRAINT "GeneratedQuote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeneratedQuote" ADD CONSTRAINT "GeneratedQuote_responseId_fkey" FOREIGN KEY ("responseId") REFERENCES "DailyResponse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseSession" ADD CONSTRAINT "ExerciseSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseSession" ADD CONSTRAINT "ExerciseSession_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserKnowledgeProgress" ADD CONSTRAINT "UserKnowledgeProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserKnowledgeProgress" ADD CONSTRAINT "UserKnowledgeProgress_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "KnowledgeArticle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramStep" ADD CONSTRAINT "ProgramStep_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserProgramProgress" ADD CONSTRAINT "UserProgramProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserProgramProgress" ADD CONSTRAINT "UserProgramProgress_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserProgramProgress" ADD CONSTRAINT "UserProgramProgress_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "ProgramStep"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportConnection" ADD CONSTRAINT "SupportConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SharedContent" ADD CONSTRAINT "SharedContent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SharedContent" ADD CONSTRAINT "SharedContent_sharedWithId_fkey" FOREIGN KEY ("sharedWithId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Insight" ADD CONSTRAINT "Insight_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
