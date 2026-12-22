BEGIN;
ALTER TABLE "PumpSensor"
  ADD COLUMN jarak_permukaan_cm DOUBLE PRECISION,
  ADD COLUMN koreksi_cm DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN batas_on DOUBLE PRECISION NOT NULL DEFAULT 2,
  ADD COLUMN batas_off DOUBLE PRECISION NOT NULL DEFAULT 5,
  ADD COLUMN batas_unit TEXT NOT NULL DEFAULT 'cm' CHECK (batas_unit = 'cm'),
  ADD COLUMN "lastRequest" "PumpCommandStatus",
  ADD COLUMN "latestReading" JSONB;

-- Legacy tank heights do not certify a ground calibration.
UPDATE "PumpSensor" SET firebase_path = '/monitoring_air/' || name
WHERE type = 'WATER_LEVEL' AND firebase_path = '';
COMMIT;
