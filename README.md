# USUComms — Real-Time Peer-to-Peer Campus Platform

Aplikasi web Peer-to-Peer (P2P) bergaya Omegle khusus komunitas mahasiswa Universitas Sumatera Utara yang dimigrasikan dari Laravel + Vanilla JS ke stack modern:

- **Frontend (`client/`):** React (Vite) + Tailwind CSS v4 + PeerJS + Socket.io Client + Lucide Icons
- **Backend (`server/`):** Node.js + Express + Socket.io + Prisma ORM (MySQL)

---

## Fitur Utama

1. **Peer ID berbasis NIM & Sesi SPA Persisten:** Satu koneksi `new Peer(user.nim)` dan Socket.io hidup lintas halaman (`/dashboard`, `/matching`, `/friends`, `/messages`), dengan penanganan khusus error `unavailable-id` jika akun terbuka di tab/perangkat lain.
2. **Random Match (3-State UI Transition):** `lobby` → `searching` (preview kamera lokal + tombol Batal + antrean atomik Socket.io `join-queue`/`leave-queue`/`match-found`) → `connected` (split-screen kamera lokal/lawan + tombol Mute, Toggle Cam, Add Friend, Next/Skip, Stop di kiri; chat teks & kirim file maks 10 MB via WebRTC DataChannel di kanan).
3. **Auto-Requeue saat Di-Skip (`skip-peer`):** Jika salah satu pengguna menekan **Next / Skip**, lawan bicara menerima sinyal `skip-peer` (via Socket.io dan DataChannel), membersihkan obrolan lama, mempertahankan kamera tetap aktif, dan otomatis masuk kembali ke antrean pencarian.
4. **Halaman Teman (`/friends`):** Pencarian mahasiswa berdasarkan NIM atau nama, kirim permintaan pertemanan, kotak verifikasi masuk (Terima/Tolak), daftar teman terverifikasi (`accepted`) dengan status Online/Offline real-time via Socket.io, dan tombol Chat langsung.
5. **Direct P2P Chat (`/messages`):** Sidebar teman terverifikasi; klik teman untuk langsung membangun DataChannel `peer.connect(friend.nim)` guna berkirim teks dan file tanpa melalui Random Match dan tanpa penyimpanan pesan di server.
6. **Edge Case Protection:** Fallback kamera bertingkat (`Video+Audio → Audio-only → Text-only`), Ghost Peer Watchdog (6 detik), DataChannel Liveness Watchdog (ping 3–4 detik / timeout 7–9 detik), serta pembersihan otomatis saat browser ditutup mendadak.

---

## Prasyarat

- **Node.js** ≥ 20 (`v22+` direkomendasikan) & **npm**
- **MySQL Server** aktif (XAMPP / MariaDB / MySQL 8)

---

## Panduan Instalasi & Menjalankan Proyek

### 1. Siapkan Database MySQL & Backend (`server/`)

1. Buat database kosong di MySQL (misalnya `usucomms`):
   ```sql
   CREATE DATABASE usucomms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Masuk ke folder `server`, salin `.env.example` menjadi `.env`, lalu sesuaikan `DATABASE_URL` dan `JWT_SECRET`:
   ```bash
   cd server
   cp .env.example .env
   ```
   Contoh isi `server/.env`:
   ```env
   PORT=5000
   NODE_ENV=development
   CLIENT_ORIGIN=http://localhost:5173
   DATABASE_URL="mysql://root:@127.0.0.1:3306/usucomms"
   JWT_SECRET="ganti_dengan_secret_acak_minimal_32_karakter"
   JWT_EXPIRES_IN="7d"
   WEBRTC_STUN_URL="stun:stun.l.google.com:19302"
   ```

3. Instal dependensi (jika belum), jalankan migrasi Prisma, dan opsional isi akun demo:
   ```bash
   npm install
   npx prisma generate
   npx prisma migrate dev --name init
   npm run prisma:seed
   ```
   > **Akun Demo Seeder** (password semua akun: `password123`):
   > - `nadia.putri@students.usu.ac.id` (NIM: `231402001`)
   > - `rizky.pratama@students.usu.ac.id` (NIM: `220401045`)
   > - `siti.aisyah@students.usu.ac.id` (NIM: `240502018`)

4. Jalankan server Express + Socket.io:
   ```bash
   npm run dev
   ```
   Server berjalan di `http://localhost:5000` (cek `GET http://localhost:5000/api/health`).

---

### 2. Jalankan Frontend SPA (`client/`)

Buka terminal baru, masuk ke folder `client`:

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Aplikasi frontend tersedia di `http://localhost:5173`.

Untuk build produksi:
```bash
npm run build
npm run preview
```

---

## Ringkasan API & Event Socket.io

### REST API (`/api`)
- `POST /api/auth/register` — Registrasi akun mahasiswa baru (NIM unik)
- `POST /api/auth/login` — Login & terbitkan JWT
- `POST /api/auth/logout` — Logout & update status offline
- `GET /api/auth/me` — Profil user aktif, preferensi, dan konfigurasi ICE server
- `PATCH /api/profile` — Perbarui profil mahasiswa
- `PUT /api/settings` — Perbarui pengaturan privasi Random Match
- `GET /api/users/search?q=` — Cari mahasiswa berdasarkan NIM atau nama
- `GET /api/friends` — Daftar teman terverifikasi (`accepted`), permintaan masuk, dan statistik
- `POST /api/friends/request` — Kirim permintaan pertemanan (mendukung auto-accept jika mutual)
- `POST /api/friends/respond` — Terima atau tolak permintaan pertemanan

### Socket.io Events
- `presence:peers_update` & `presence:friend_status` — Pembaruan status Online/Offline real-time berbasis `nim`
- `join-queue` — Masuk ke antrean Random Match atomik (`{ excludeNim }`)
- `leave-queue` — Keluar dari antrean Random Match
- `match-found` — Dipancarkan ke kedua peer saat pasangan ditemukan (`{ roomId, isInitiator, peer }`)
- `skip-peer` — Sinyal saat pengguna menekan Next/Skip agar lawan tetap berada di status `searching` (auto-requeue)
- `match-ended` / `partner-ended` / `partner-disconnected` — Pembersihan instan saat panggilan diakhiri atau browser ditutup mendadak
- `friend:request_received` & `friend:request_responded` — Notifikasi pertemanan real-time
