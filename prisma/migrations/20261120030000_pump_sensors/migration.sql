CREATE TYPE "SensorType" AS ENUM ('WATER_LEVEL', 'WATER_FLOW', 'SOIL_MOISTURE', 'SOIL_PH', 'WATER_PH', 'TEMPERATURE', 'HUMIDITY', 'RAINFALL', 'LIGHT', 'WATER_EC', 'SOIL_EC', 'WATER_TURBIDITY');

CREATE TABLE "PumpSensor" (
    "id" SERIAL NOT NULL,
    "pumpId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" "SensorType" NOT NULL,

    CONSTRAINT "PumpSensor_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PumpSensor_pumpId_idx" ON "PumpSensor"("pumpId");

ALTER TABLE "PumpSensor" ADD CONSTRAINT "PumpSensor_pumpId_fkey" FOREIGN KEY ("pumpId") REFERENCES "FieldPump"("id") ON DELETE CASCADE ON UPDATE CASCADE;
