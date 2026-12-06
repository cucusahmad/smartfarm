ALTER TABLE "FieldPump"
    ADD COLUMN "runningSince" TIMESTAMP(3),
    ADD COLUMN "countdownStartedAt" TIMESTAMP(3),
    ADD COLUMN "offAt" TIMESTAMP(3);

CREATE INDEX "actuator_history_recordedAt_id_idx" ON "actuator_history"("recordedAt", "id");
