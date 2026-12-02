ALTER TABLE "PumpSensor"
ADD COLUMN "reporting_interval_ms" INTEGER NOT NULL DEFAULT 5000,
ADD CONSTRAINT "PumpSensor_reporting_interval_ms_check"
CHECK ("reporting_interval_ms" BETWEEN 1000 AND 3600000);
