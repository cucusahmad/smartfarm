BEGIN;

ALTER TABLE "User" ADD COLUMN public_id UUID NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX "User_public_id_key" ON "User"(public_id);

CREATE TABLE poktan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama_poktan TEXT NOT NULL,
  nama_ketua TEXT NOT NULL,
  no_hp TEXT NOT NULL,
  desa TEXT NOT NULL,
  kecamatan TEXT NOT NULL,
  kabupaten TEXT NOT NULL,
  provinsi TEXT NOT NULL,
  alamat TEXT NOT NULL,
  manager_id INTEGER REFERENCES "User"(id) ON DELETE SET NULL ON UPDATE CASCADE,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX poktan_manager_id_key ON poktan(manager_id);

CREATE TABLE petani (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poktan_id UUID NOT NULL REFERENCES poktan(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  nama_petani TEXT NOT NULL,
  nik TEXT,
  no_hp TEXT NOT NULL,
  alamat TEXT NOT NULL,
  user_id UUID REFERENCES "User"(public_id) ON DELETE SET NULL ON UPDATE CASCADE,
  status_aktif BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(3) NOT NULL
);
CREATE INDEX petani_poktan_id_idx ON petani(poktan_id);
CREATE UNIQUE INDEX petani_user_id_key ON petani(user_id);

INSERT INTO poktan (nama_poktan, nama_ketua, no_hp, desa, kecamatan, kabupaten, provinsi, alamat, manager_id, updated_at)
SELECT COALESCE(NULLIF(name, ''), username), '', COALESCE(phone, ''), '', '', '', '', '', id, CURRENT_TIMESTAMP
FROM "User" WHERE role = 'POKTAN';

WITH fallback AS (
  INSERT INTO poktan (nama_poktan, nama_ketua, no_hp, desa, kecamatan, kabupaten, provinsi, alamat, updated_at)
  SELECT 'Belum ditetapkan', '', '', '', '', '', '', '', CURRENT_TIMESTAMP
  WHERE EXISTS (
    SELECT 1 FROM "User" u LEFT JOIN poktan g ON g.manager_id = u."poktanId"
    WHERE u.role = 'PETANI' AND g.id IS NULL
  )
  RETURNING id
)
INSERT INTO petani (poktan_id, nama_petani, no_hp, alamat, user_id, updated_at)
SELECT COALESCE(g.id, (SELECT id FROM fallback)), COALESCE(NULLIF(u.name, ''), u.username),
       COALESCE(u.phone, ''), '', u.public_id, CURRENT_TIMESTAMP
FROM "User" u LEFT JOIN poktan g ON g.manager_id = u."poktanId"
WHERE u.role = 'PETANI';

ALTER TABLE "FarmField" ADD COLUMN farmer_profile_id UUID;
UPDATE "FarmField" f SET farmer_profile_id = p.id
FROM "User" u JOIN petani p ON p.user_id = u.public_id
WHERE f."farmerId" = u.id;
ALTER TABLE "FarmField" DROP COLUMN "farmerId";
ALTER TABLE "FarmField" RENAME COLUMN farmer_profile_id TO "farmerId";
ALTER TABLE "FarmField" ADD CONSTRAINT "FarmField_farmerId_fkey"
  FOREIGN KEY ("farmerId") REFERENCES petani(id) ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "FarmField_farmerId_idx" ON "FarmField"("farmerId");

ALTER TABLE "User" DROP COLUMN "poktanId", DROP COLUMN phone;
UPDATE "User" SET name = NULL WHERE role IN ('POKTAN', 'PETANI');

COMMIT;
