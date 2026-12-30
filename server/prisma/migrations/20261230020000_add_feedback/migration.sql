BEGIN;

-- CreateTable
CREATE TABLE "Feedback" (
    "id" SERIAL NOT NULL,
    "body" VARCHAR(500) NOT NULL,
    "userId" INTEGER NOT NULL,
    "songId" INTEGER NOT NULL,
    "slot" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Feedback_slot_check" CHECK ("slot" BETWEEN 1 AND 5),
    CONSTRAINT "Feedback_body_check" CHECK (char_length(btrim("body")) > 0)
);

-- CreateIndex
CREATE INDEX "Feedback_songId_id_idx" ON "Feedback"("songId", "id" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "Feedback_userId_songId_slot_key" ON "Feedback"("userId", "songId", "slot");

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
