# Panduan Setup PostgreSQL (pgAdmin & Supabase) + Monitoring Real-Time Vercel

Dokumen ini menjelaskan cara menyiapkan database PostgreSQL secara lokal di **pgAdmin**, memindahkannya ke **Supabase**, serta menghubungkannya ke **Vercel** agar **Blue Team (Admin)** dapat memantau aktivitas pentest **Red Team** secara **real-time**.

---

## 1. Setup & Pengujian di PostgreSQL Lokal (pgAdmin)

1. Buka **pgAdmin 4** di laptop Anda.
2. Buat database baru (klik kanan *Databases* → *Create* → *Database...*), beri nama misalnya `sikece_db`.
3. Buka **Query Tool** pada database `sikece_db`.
4. Buka dan jalankan seluruh isi file [`supabase/schema_and_seed.sql`](supabase/schema_and_seed.sql).
5. Verifikasi tabel & data:
   ```sql
   SELECT COUNT(*) AS total_siswa FROM public.students; -- Harus 32 siswa
   SELECT username, role, clearance_level FROM public.users;
   ```
   > Skrip SQL sudah dibuat kompatibel dengan pgAdmin lokal (blok `supabase_realtime` dilewati otomatis jika belum ada di PostgreSQL lokal).

---

## 2. Migrasi ke Supabase (Cloud PostgreSQL + Realtime)

1. Buat project baru di [https://supabase.com](https://supabase.com) (Free tier sudah mendukung PostgreSQL + Realtime).
2. Masuk ke **SQL Editor** di dashboard Supabase → klik **New query**.
3. Copy-paste seluruh isi [`supabase/schema_and_seed.sql`](supabase/schema_and_seed.sql) lalu klik **Run**.
   *(Atau jika sudah memodifikasi data di pgAdmin lokal, Anda dapat mengekspor dump dari pgAdmin menggunakan `pg_dump` lalu mengimpornya ke connection string PostgreSQL Supabase).*
4. Pastikan **Realtime** aktif untuk tabel `public.audit_logs`:
   - Buka **Database → Publications → `supabase_realtime`** di dashboard Supabase dan pastikan tabel `audit_logs` dalam kondisi **ON** (skrip SQL di atas sudah mencoba mengaktifkannya secara otomatis).
5. Ambil kredensial API di **Project Settings → API**:
   - `Project URL` → untuk `VITE_SUPABASE_URL`
   - `anon public` key → untuk `VITE_SUPABASE_ANON_KEY`

---

## 3. Pengaturan Lokal & Deploy ke Vercel

### A. Untuk Pengujian Lokal (`npm run dev`)
Buat file `.env` di root project (berdasarkan `.env.example`):
```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

### B. Untuk Deploy di Vercel
1. Push repository ke GitHub/GitLab/Bitbucket, lalu impor project di Vercel.
2. Buka **Project Settings → Environment Variables** di Vercel dan tambahkan:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Lakukan **Redeploy** agar variabel terbaca pada build Vite.

---

## 4. Cara Mengubah Password Admin & Operator TU

1. Login sebagai **Admin** (`admin` / `admin123` pada seed awal).
2. Buka menu **Pengaturan → Manajemen Pengguna** (atau halaman **Profil Saya** untuk mengganti password akun yang sedang login).
3. Ubah kata sandi akun `admin` dan `operator`.
4. Password baru otomatis di-hash dengan **PBKDF2-HMAC-SHA256 (100.000 iterasi + salt)** dan disimpan ke tabel `public.users` di Supabase sehingga berlaku lintas seluruh perangkat penguji.

---

## 5. Cara Kerja Blue Team Real-Time Monitoring

Ketika project sudah di-deploy di Vercel dengan Supabase aktif:
- **Red Team (Kelompok Penguji)** mengakses URL Vercel dari laptop mereka masing-masing dan mencoba melakukan pentest:
  - *Brute force* login (terblokir setelah 5x gagal, tercatat `DENY` / `CRITICAL`).
  - Memodifikasi token JWT di `localStorage` (terdeteksi oleh `verifyJWT` HMAC-SHA256, tercatat `CRITICAL`).
  - Memaksa akses rute/API lintas role atau lintas kelas ABAC (tercatat `DENY`).
  - Memanipulasi `state` / `code` pada callback OAuth 2.0 (`/oauth/callback`) (tercatat `CRITICAL`).
- **Blue Team (Anda sebagai Admin)** cukup membuka **Dashboard** (`/dashboard`) atau **Keamanan → Encryption & Audit Trail** (`/security`):
  - Status berubah menjadi **Supabase Realtime Aktif**.
  - Setiap serangan Red Team dari perangkat lain langsung masuk ke layar Anda secara real-time lengkap dengan *notifikasi alert*, aktor, aksi, detail, `clientInfo` (path & User-Agent), serta hash SHA-256.
