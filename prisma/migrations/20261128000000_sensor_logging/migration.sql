BEGIN;
ALTER TABLE "PumpSensor"
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "logging_enabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "logging_interval_seconds" INTEGER NOT NULL DEFAULT 300 CHECK ("logging_interval_seconds" BETWEEN 5 AND 31536000),
  ADD COLUMN "retention_days" INTEGER DEFAULT 365 CHECK ("retention_days" BETWEEN 1 AND 36500),
  ADD COLUMN "last_logged_at" TIMESTAMP(3),
  ADD COLUMN "firebase_path" TEXT NOT NULL DEFAULT '';

CREATE TABLE "sensor_logs" (
  "id" BIGSERIAL PRIMARY KEY,
  "sensor_id" INTEGER NOT NULL REFERENCES "PumpSensor"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "data" JSONB NOT NULL,
  "recorded_at" TIMESTAMP(3) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "sensor_logs_sensor_id_recorded_at_key"
  ON "sensor_logs" ("sensor_id", "recorded_at");

CREATE TABLE "sensor_logging_status" (
  "id" INTEGER PRIMARY KEY,
  "checked_at" TIMESTAMP(3) NOT NULL,
  "saved" INTEGER NOT NULL,
  "errors" INTEGER NOT NULL,
  "expired" INTEGER NOT NULL DEFAULT 0
);
COMMIT;
