CREATE TYPE "PumpCommandStatus" AS ENUM ('ON', 'OFF');

CREATE TABLE "actuator_history" (
    "id" BIGSERIAL NOT NULL,
    "fieldId" INTEGER NOT NULL,
    "pumpId" INTEGER NOT NULL,
    "pumpName" TEXT NOT NULL,
    "fieldName" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "status" "PumpCommandStatus" NOT NULL,
    "initial" BOOLEAN NOT NULL,
    "power" DECIMAL(14,4) NOT NULL,
    "powerUnit" TEXT NOT NULL,
    "flowRate" DECIMAL(14,4) NOT NULL,
    "measuredFlowRate" DOUBLE PRECISION,
    "flowMeasuredAt" TIMESTAMP(3),
    "recordedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "actuator_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "actuator_history_pumpId_id_idx" ON "actuator_history"("pumpId", "id");
CREATE INDEX "actuator_history_fieldId_id_idx" ON "actuator_history"("fieldId", "id");

ALTER TABLE "actuator_history" ADD CONSTRAINT "actuator_history_fieldId_fkey"
    FOREIGN KEY ("fieldId") REFERENCES "FarmField"("id") ON DELETE CASCADE ON UPDATE CASCADE;
