BEGIN;

ALTER TABLE "User"
  ADD COLUMN created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN deleted_at TIMESTAMP(3);

ALTER TABLE poktan RENAME COLUMN manager_id TO user_id;
ALTER TABLE poktan RENAME CONSTRAINT poktan_manager_id_fkey TO poktan_user_id_fkey;
ALTER INDEX poktan_manager_id_key RENAME TO poktan_user_id_key;

ALTER TABLE petani ADD COLUMN account_id INTEGER;
UPDATE petani p SET account_id = u.id FROM "User" u WHERE p.user_id = u.public_id;
ALTER TABLE petani DROP COLUMN user_id;
ALTER TABLE petani RENAME COLUMN account_id TO user_id;
ALTER TABLE petani ADD CONSTRAINT petani_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES "User"(id) ON DELETE SET NULL ON UPDATE CASCADE;
CREATE UNIQUE INDEX petani_user_id_key ON petani(user_id);

ALTER TABLE "User" DROP COLUMN public_id, DROP COLUMN name;

COMMIT;
