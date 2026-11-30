CREATE TYPE "PaddyType" AS ENUM ('IRRIGATED', 'RAINFED', 'LOWLAND_SWAMP', 'TIDAL');

CREATE TABLE "FarmField" (
    "id" SERIAL NOT NULL,
    "ownerId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "area" DECIMAL(14,2) NOT NULL,
    "address" TEXT NOT NULL,
    "commodity" TEXT NOT NULL,
    "soilType" TEXT NOT NULL,
    "paddyType" "PaddyType" NOT NULL,
    CONSTRAINT "FarmField_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "FarmField_area_positive" CHECK ("area" > 0),
    CONSTRAINT "FarmField_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "FarmField_ownerId_idx" ON "FarmField"("ownerId");
