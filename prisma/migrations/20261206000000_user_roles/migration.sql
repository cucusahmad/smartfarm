CREATE TYPE "UserRole" AS ENUM ('SUPERADMIN', 'POKTAN', 'PETANI');

ALTER TABLE "User"
  ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'POKTAN',
  ADD COLUMN "name" TEXT,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "poktanId" INTEGER;

UPDATE "User" SET "role" = 'SUPERADMIN' WHERE "username" = 'admin';

ALTER TABLE "FarmField" ADD COLUMN "farmerId" INTEGER;

CREATE INDEX "User_poktanId_idx" ON "User"("poktanId");
CREATE INDEX "FarmField_farmerId_idx" ON "FarmField"("farmerId");

ALTER TABLE "User" ADD CONSTRAINT "User_poktanId_fkey"
  FOREIGN KEY ("poktanId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FarmField" ADD CONSTRAINT "FarmField_farmerId_fkey"
  FOREIGN KEY ("farmerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
