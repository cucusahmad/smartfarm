# Smart Farm

Aplikasi Next.js untuk pemantauan irigasi dan kontrol pompa. Landing page ada di `/`, login di `/login`, dan dashboard di `/dashboard`.

## Menjalankan secara lokal

1. Isi `DATABASE_URL` di `.env` dengan koneksi PostgreSQL yang valid. Contoh format `postgresql://USER:PASSWORD@localhost:5432/smartfarm`.
2. Jalankan perintah berikut dari folder aplikasi.

   ```sh
   npm install
   npx prisma migrate deploy --config prisma.config.ts
   npx prisma generate --config prisma.config.ts
   npm run dev
   ```

3. Buka `http://localhost:3000` dan masuk dengan username `admin` dan kata sandi `123456`. Migrasi awal menambahkan akun dan menyimpan hash kata sandinya.

## Deploy ke Firebase App Hosting

1. Login melalui `firebase login` dengan akun yang memiliki akses ke proyek `smartfarm-7f41d` pada paket Blaze. Buat atau pilih backend melalui `firebase init apphosting --project smartfarm-7f41d`. Konfigurasi lokal menggunakan ID `smartfarm`. Sesuaikan `backendId` di `firebase.json` jika ID backend berbeda.
2. Siapkan database PostgreSQL produksi yang dapat dijangkau backend. Terapkan migrasi dengan `npx prisma migrate deploy --config prisma.config.ts` menggunakan koneksi produksi, lalu ganti kata sandi admin bawaan sebelum aplikasi dibuka ke publik.
3. Simpan koneksi produksi sebagai secret `DATABASE_URL` di Cloud Secret Manager dan berikan akses ke backend. Berikan akun layanan backend akses baca ke Firebase Realtime Database untuk Live Monitor.
4. Jalankan `firebase deploy --only apphosting --project smartfarm-7f41d` dari folder aplikasi. URL aplikasi akan muncul di Firebase Console setelah rollout berhasil.

## API

- `POST /api/auth/login` menerima form login dan membuat sesi.
- `POST /api/auth/logout` mengakhiri sesi.
- `GET /api/pump` membaca pengaturan pompa dari database. Endpoint memerlukan sesi.
- `PATCH /api/pump` menerima JSON `{"automatic": true}` untuk mengubah mode atau `{"active": true}` untuk menyalakan pompa dalam mode manual. Gunakan `false` untuk memilih mode manual atau mematikan pompa.

- `GET /api/sensor-history?sensor=1` membaca ringkasan histori sensor. Tambahkan `format=csv` untuk ekspor.
- `GET /api/sensor-logging?sensor=1` membaca pengaturan logging. `PUT` pada URL yang sama mengganti pengaturan dengan JSON seperti `{"active":true,"loggingEnabled":true,"loggingIntervalSeconds":300,"retentionDays":365,"firebasePath":"/monitoring_air/air01"}`. Gunakan `null` untuk retensi tanpa batas. Kedua API sensor memerlukan sesi dan akses ke sensor milik pengguna.

## Live Monitor

Atur `GOOGLE_APPLICATION_CREDENTIALS` di lingkungan server ke path file JSON akun layanan yang memiliki akses baca Firebase Realtime Database proyek `smartfarm-7f41d`, atau gunakan kredensial bawaan dari lingkungan hosting. Simpan file kredensial di luar repositori. Di Kelola Lahan, isi nama sensor ketinggian air sesuai key dan `nama_sensor` di `monitoring_air` (misalnya `air01`). Isi nama pompa sesuai key dan `nama_pompa` di `monitoring_pompa` (misalnya `pompa01`). Live Monitor mengabaikan node lama `esp32_01`.

Server mendengarkan perubahan Firebase untuk perangkat terdaftar pada lahan milik pengguna dan meneruskannya langsung ke browser. Dialog Live Monitor menampilkan hingga 60 sampel per sensor dan status pompa yang dilaporkan perangkat. Tombol kontrol pada dashboard menyimpan pengaturan pompa di PostgreSQL.

## Histori sensor

Buka **Manajemen lahan → Kelola sensor** untuk mengatur status aktif, logging, interval, retensi, dan Firebase path. Sensor lama mendapat interval 300 detik dan retensi 365 hari. Isi path perangkat pada sensor lama untuk mulai menyimpan histori. **Histori Sensor** menampilkan grafik, statistik, tabel berhalaman, dan ekspor CSV untuk sensor pada lahan milik pengguna. Filter dan grafik menggunakan WIB. CSV menggunakan timestamp UTC dan menyertakan payload JSON lengkap.

Pilih rentang di kartu sensor pada dialog **Live Monitor** untuk melihat histori PostgreSQL. Grafik realtime ketinggian air tetap memakai listener Firebase yang sudah ada. Grafik histori menggunakan rata-rata per kelompok waktu, maksimal 240 titik. Statistik dihitung dari setiap pengukuran dalam rentang terpilih.

### Menjalankan worker di development

1. Gunakan Node.js 24 atau lebih baru dan siapkan `DATABASE_URL` serta kredensial Firebase seperti di bagian Live Monitor.
2. Tambahkan izin pembacaan di lingkungan worker. Kunci JSON adalah ID pengguna pemilik lahan di PostgreSQL. Nilai setiap kunci berisi path lengkap yang boleh dibaca untuk pemilik tersebut. Berikan izin hanya pada node satu perangkat milik pengguna.

   ```dotenv
   SENSOR_FIREBASE_PATH_GRANTS='{"1":["/monitoring_air/air01","/monitoring_air/air02","/telemetry/soil01"]}'
   ```

3. Jalankan migrasi dan generate Prisma Client, lalu jalankan worker di terminal terpisah dari `npm run dev`.

   ```sh
   npx --no-install prisma migrate deploy --config prisma.config.ts
   npx --no-install prisma generate --config prisma.config.ts
   npm run worker
   ```

4. Masukkan path yang sama pada form sensor. Sensor dengan path yang sudah diizinkan dapat ditambah atau dihapus tanpa restart. Jika daftar izin lingkungan berubah, restart worker untuk memuat daftar baru.

Worker memakai listener realtime Firebase pada path masing-masing sensor dan menyimpan pembacaan valid terbaru ketika intervalnya tercapai. Worker memuat ulang konfigurasi dari PostgreSQL setiap 10 detik, termasuk perubahan interval, status aktif, path, serta penambahan dan penghapusan sensor. Firebase Admin SDK menyambung ulang saat jaringan pulih. Worker mencoba memasang ulang listener yang dibatalkan dengan jeda bertahap. `updated_at` harus berupa Unix timestamp dalam detik atau milidetik. Worker melewati data yang berusia 120 detik atau lebih, terlalu jauh di masa depan, ditandai offline, atau tidak memiliki pengukuran yang valid. Nama field numerik per tipe didefinisikan di `lib/sensor-logging-policy.ts`. Tambahkan nama field perangkat di sana jika diperlukan. Interval dihitung dari waktu transaksi penyimpanan terakhir. Saat worker berhenti, pembacaan lama dari Firebase yang sudah ditimpa perangkat tidak dapat diisi ulang.

### Menjalankan worker di production

Worker yang sama memuat ulang relasi pompa dan sensor setiap 5 detik dan menulis ulang perintah ke `/monitoring_pompa/{nama_pompa}`. Gunakan nama Firebase yang unik untuk setiap pompa dan sensor. Di form sensor, isi **Interval kirim perangkat (ms)** sesuai firmware. Sensor lama mendapat nilai awal 5000 ms. Worker menganggap data kedaluwarsa setelah dua interval kirim. Interval penyimpanan histori tetap diatur terpisah.

Jalankan satu instance worker untuk setiap Realtime Database dan berikan akun layanannya akses tulis pada node perintah pompa. Daftar `SENSOR_FIREBASE_PATH_GRANTS` berlaku untuk penyimpanan histori. Firmware pompa harus membaca perintah dari node yang sesuai dengan namanya dan mematikan relay jika perintah kedaluwarsa. Firmware dapat melaporkan keadaan relay aktual melalui path terpisah seperti `/status_relay_pompa/{nama_pompa}`.

Di Live Monitor, pilih **Manual** lalu **Nyalakan (ON)** atau **Matikan (OFF)**. Peralihan ke mode manual dimulai dari OFF. Worker menerbitkan pilihan itu dengan `mode: "MANUAL"` pada siklus berikutnya. Mode **Otomatis** memakai permintaan sensor dan mematikan pompa jika data sensor terkait tidak valid atau kedaluwarsa.

Untuk menampilkan baterai dan RSSI, sertakan `baterai_persen` (0–100), `baterai_volt` (V), dan `rssi_dbm` (dBm) pada payload Firebase bersama `updated_at`. Sensor air memakai `/monitoring_air/{nama_sensor}`; sensor lain dapat memakai `/monitoring_sensor/{nama_sensor}`. Keduanya menyertakan `nama_sensor`. Node pompa menerbitkan telemetri dan `status_pompa` aktual (ON/OFF) di `/status_relay_pompa/{nama_pompa}`. Node pompa perlu melapor sebelum ambang kedaluwarsa 15 detik. Field `online: false` atau `offline: true` langsung menandai node offline. Baterai dan RSSI ditampilkan saat telemetri node masih berlaku.

Untuk menjalankan Next.js dan worker pada host yang sama, gunakan PM2 dengan Node.js 24. Siapkan `DATABASE_URL`, `GOOGLE_APPLICATION_CREDENTIALS` atau Application Default Credentials dari identitas host, dan `SENSOR_FIREBASE_PATH_GRANTS`. Opsional, gunakan `FIREBASE_DATABASE_URL` untuk mengganti URL Realtime Database khusus worker. Worker memuat `.env` dari direktori aplikasi. PM2 juga dapat mewariskan nilai dari lingkungan layanan.

```sh
npm ci
npx prisma migrate deploy --config prisma.config.ts
npm run build
pm2 start ecosystem.config.cjs
pm2 save
pm2 logs smartfarm-sensor-logger
```

Konfigurasikan `pm2 startup` pada host untuk menjalankan kembali kedua proses setelah reboot. Bila Next.js tetap di Firebase App Hosting, jalankan hanya worker dengan `pm2 start ecosystem.config.cjs --only smartfarm-sensor-logger` pada host yang selalu aktif dan terhubung ke PostgreSQL yang sama.

Dashboard Histori Sensor menampilkan heartbeat worker terbaru dan status gangguan. Transaksi mengunci baris sensor dan unique index mencegah duplikasi per sensor dan timestamp.

Worker mengecek retensi setiap menit dan menghapus hingga 100 pembacaan kedaluwarsa per sensor pada setiap putaran, dalam batch maksimal 10 sensor. Retensi **Tanpa batas** mengecualikan sensor dari cleanup. Penghapusan master sensor melalui manajemen lahan juga menghapus log sensor tersebut melalui foreign key.

### Pengujian logging

Jalankan `npm run test:sensors` setelah Prisma Client dibuat. Tetapkan `SENSOR_TEST_DATABASE_URL` bila ingin memakai PostgreSQL khusus pengujian. Pengujian membuat schema sementara dengan migrasi lengkap, menjalankan worker dengan payload Firebase simulasi, lalu menghapus schema tersebut. Role PostgreSQL harus punya izin membuat schema pada database uji.
#   s m a r t f a r m  
 
