Dokumen spesifikasi terpadu berikut merupakan cetak biru lengkap pengembangan **Modul Admin Frontend SIKECE (*Sistem Identifikasi Kehadiran Cerdas Elektronik*)** berbasis **React 18 + Tailwind CSS + Vite + React Router** untuk mitra **YPI Pondok Pesantren Madrasah Aliyah (MA) Sirnamiskin Bandung**. Seluruh rancangan dikunci pada identitas visual mockup dan memisahkan tanggung jawab sisi klien (*frontend*) secara tegas dari layanan *backend* FastAPI maupun modul *AI/ML*.

---

## 1. Aturan Design System & Standar Visual (Mockup Lock)

Seluruh halaman dan komponen baru wajib mematuhi token desain yang telah ditetapkan pada `tailwind.config.js` dan `README.md`:

| Token Warna | Kode Hex | Aturan Penggunaan di Antarmuka Admin |
| --- | --- | --- |
| `brand-dark` | `#173528` | Latar `Navbar`, teks judul utama, header tabel, dan aksen garis kop cetak. |
| `brand` | `#1F6B3D` | Tombol aksi utama (*Simpan*, *Buka Kamera*, *Ekspor*), ikon aktif, dan fokus input. |
| `brand-light` | `#E3F3D1` | Latar menu navigasi aktif, badge status **Tepat Waktu / Terdaftar**, dan toast sukses. |
| `brand-surface` | `#F2F5ED` | Latar belakang utama kanvas halaman di luar kartu konten (`bg-brand-surface`). |
| `warn-bg` / `warn-text` | `#FCEFD9` / `#B5790A` | Badge status **Terlambat / Belum Presensi / Perlu Foto Ulang**, serta toast peringatan. |
| Netral & Semantik | `#FFFFFF` / `#DC2626` | Kartu konten putih (`border-slate-200/80 rounded-xl`), serta aksen merah lembut (`bg-red-50 text-red-700`) khusus status **Alpa** dan konfirmasi hapus data. |

* **Tipografi & Ikon**: Menggunakan font `Inter` secara global dan pustaka ikon `lucide-react` secara konsisten.
* **Penyeragaman Domain Biometrik**: Seluruh sisa label, komentar data, dan ikon bertema `"Scan QR"` dari *scaffold* awal dihapus total dan diganti menjadi **Face Recognition / Pemindaian Wajah**.


* **Layout & Responsivitas**: Mengganti seluruh padding horizontal tetap `px-10` menjadi `px-4 sm:px-6 lg:px-10` agar antarmuka tetap proporsional saat dioperasikan melalui laptop, PC meja TU, maupun gawai (tablet/smartphone) milik sekolah.



---

## 2. Peta Rute & Arsitektur Navigasi Admin

### A. Daftar Lengkap Rute Aplikasi (`App.jsx`)

| Kategori | Path URL | Komponen Halaman | Akses & Fungsi Utama |
| --- | --- | --- | --- |
| **Publik** | `/login` | `LoginAdmin.jsx` | Form autentikasi admin/operator, validasi kredensial, penyimpanan sesi JWT, dan modal panduan *Lupa Kata Sandi*. |
| **Operasional** | `/dashboard` | `AdminDashboard.jsx` | Halaman beranda pasca-login: ringkasan `StatCards` real-time, grafik tren kehadiran, daftar murid belum presensi hari ini, dan indikator koneksi API. |
|  | `/scan` (atau `/`) | `ScanPresensi.jsx` | Layar pemindaian wajah langsung (*live webcam* + mode *fullscreen kiosk* terkunci PIN) untuk antrean presensi siswa. |
| **Data Master** | `/daftar-murid` | `DaftarMurid.jsx` | Tabel master siswa, pencarian *debounced*, filter kelas aktif, sorting kolom, status dataset wajah, dan unduh daftar `.csv`. |
|  | `/daftar-murid/:nis` | `DetailMurid.jsx` | Profil lengkap siswa, modul **pengambilan/pembaruan sampel foto wajah multi-sudut**, riwayat absensi individu, dan tombol *Simpan & Lanjut Murid Berikutnya*. |
|  | `/daftar-murid/import` | `ImportMurid.jsx` | Unggah data siswa massal via `.csv`/`.xlsx`, unduh template format, dan tabel *preview* validasi baris sebelum disimpan. |
|  | `/kelas` | `ManajemenKelas.jsx` | CRUD rombongan belajar (misal X-A, XI-IPA, XII-IPS), penugasan wali kelas, dan pengelolaan tahun ajaran/semester aktif. |
| **Presensi & Laporan** | `/history-presensi` | `HistoryPresensi.jsx` | Log transaksi presensi harian, filter tanggal/kelas/status, pagination, dan modal koreksi status manual (**Izin / Sakit / Alpa**). |
|  | `/rekap-laporan` | `RekapLaporan.jsx` | Matriks rekapitulasi kehadiran bulanan/semester per kelas, widget pantauan kedisiplinan, ekspor `.csv`/`.xlsx`, dan cetak PDF berkop resmi. |
| **Sistem & Akun** | `/pengaturan` | `PengaturanSistem.jsx` | Halaman bertab: *(1) Jam Masuk & Sesi Pulang*, *(2) Kalender Libur Akademik*, *(3) Manajemen Akun Operator/Guru*, dan *(4) Log Aktivitas Admin*. |
|  | `/profil` & `/panduan` | `ProfilAdmin.jsx` & `PanduanOperasional.jsx` | Pengaturan profil & ubah kata sandi admin, serta panduan visual singkat alur operasional sesuai *User Manual Book*.

 |
| **Fallback** | `/unauthorized` & `*` | `Forbidden403.jsx` & `NotFound404.jsx` | Penanganan pembatasan hak akses role dan rute tidak ditemukan agar tidak merender layar putih. |

### B. Struktur `Navbar.jsx` (5 Menu Utama + Mobile Drawer)

Agar header `#173528` tetap ringkas dan tidak penuh sesak:

1. **Dashboard** (`/dashboard`)
2. **Scan Presensi** (`/scan`)
3. **Data Master** — *dropdown* ke **Daftar Murid** (`/daftar-murid`) dan **Data Kelas** (`/kelas`)
4. **Presensi** — *dropdown* ke **Riwayat Harian** (`/history-presensi`) dan **Rekap Laporan** (`/rekap-laporan`)
5. **Pengaturan** (`/pengaturan`) — dilengkapi *dropdown* akun di sisi kanan untuk **Profil Saya** (`/profil`), **Panduan Sistem** (`/panduan`), dan **Keluar**.

---

## 3. Spesifikasi Fungsional Lengkap per Halaman

### 1. Autentikasi (`/login`)

* Kartu formulir terpusat di atas latar `brand-surface` (`#F2F5ED`) dengan logo SIKECE dan identitas **MA Sirnamiskin**.
* Input **Username, Email, atau NIP** dan **Kata Sandi** dengan tombol *show/hide password*, penguncian tombol submit saat proses login berlangsung, pesan validasi error yang jelas, serta tautan *"Lupa kata sandi?"* yang membuka modal informasi kontak pemulihan akun.
* **Tanpa tombol demo / *quick-fill*** pada halaman login — seluruh pengguna wajib mengetikkan kredensial secara manual untuk masuk.

#### Daftar Akun Pengujian (1 Admin & 2 Guru — Pembagian 4 Kelas dari `sikece-backend/data/classes.json`)

| Aktor | Nama & Jabatan | NIP | Username | Email | Password Awal | Role & Clearance | Kelas yang Diampu (`assignedClasses`) |
|---|---|---|---|---|---|---|---|
| **Admin** | Dewi Nurhayati, S.Pd. (Kepala Staf TU & Admin SIKECE) | `198904122015032001` | `admin` | `dewi.nurhayati@masirnamiskin.sch.id` | `admin123` | `Admin` (L3 — Akses Penuh) | Seluruh kelas (`["*"]`) |
| **Guru 1** | Ust. Hendra Wijaya, S.Si. (Wali Kelas XI-IPA & Pengampu X-A) | `198702152014021002` | `guru1` | `hendra.wijaya@masirnamiskin.sch.id` | `guru123` | `Guru` (L1 — Scoped ABAC) | `XI-IPA`, `X-A` |
| **Guru 2** | Siti Rahmawati, M.Pd. (Wali Kelas XII-IPS & Pengampu X-B) | `199106182018032005` | `guru2` | `siti.rahmawati@masirnamiskin.sch.id` | `guru234` | `Guru` (L1 — Scoped ABAC) | `X-B`, `XII-IPS` |

> **Catatan pengujian lokal & Supabase:**
> * Jika browser sebelumnya sudah menyimpan cache `localStorage` lama (`sikece_live_v2_users`), hapus key tersebut di DevTools → Application → Local Storage agar akun `guru1` dan `guru2` dimuat ulang.
> * Jika menggunakan Supabase, jalankan ulang bagian *Seed Users* pada `supabase/schema_and_seed.sql` agar akun `usr-3` (`guru1`) dan `usr-4` (`guru2`) tersinkron di tabel `public.users`.
> * Pembatasan rute khusus **Admin**: `/monitoring-gps`, `/daftar-murid/import`, `/kelas`, `/pengaturan`, `/security` otomatis disembunyikan dari `Navbar` dan mengembalikan halaman `403 Forbidden` (`/unauthorized`) bagi akun `Guru 1` & `Guru 2`.

### 2. Dashboard Ringkasan (`/dashboard`)

* **4 Kartu `StatCards` Dinamis**: Menghitung otomatis *Total Murid*, *Sudah Presensi* (memisahkan jumlah **Tepat Waktu** vs **Terlambat**), *Belum Presensi*, dan *Persentase Kehadiran* hari berjalan.
* **Panel Monitoring Cepat**: Daftar siswa yang belum melakukan presensi hingga jam berjalan beserta tombol pintas ke koreksi status, ditambah widget **Status Sistem** yang menampilkan indikator koneksi ke server API FastAPI dan status layanan pengenalan wajah.

### 3. Layar Pemindaian Wajah (`/scan`)

* **Pipeline Kamera Browser (`MediaDevices` & `Canvas`)**:
* Pemilih perangkat kamera (`enumerateDevices`) untuk beralih antara kamera bawaan laptop dan webcam USB eksternal.
* Pratinjau video dicerminkan secara horizontal (`scale-x-[-1]`) untuk kenyamanan siswa, sementara tangkapan frame di `<canvas>` dikompresi menjadi `JPEG` (`quality: 0.8`) berorientasi normal sebelum dikirim ke endpoint API secara periodik (menyesuaikan target verifikasi 2–2,2 detik per siswa).


* *Cleanup* otomatis (`track.stop()`) saat admin berpindah rute agar kamera langsung mati, serta penanganan layar khusus jika izin kamera ditolak (`NotAllowedError`) atau perangkat tidak terdeteksi.


* **Fitur Operasional Kiosk**:
* **Mode Fullscreen + Kunci PIN**: Menyembunyikan `Navbar` dan `Footer` saat perangkat diletakkan di gerbang/pintu masuk, dan meminta PIN Admin untuk keluar kembali ke mode manajemen.
* **Feedback Audio & Visual Real-Time**: Pemutaran nada *beep* ringan dan kartu konfirmasi instan (Nama, NIS, Kelas, Jam Scan, dan status **Tepat Waktu** / **Terlambat**) dengan *cooldown* 5 detik per siswa untuk mencegah *double-log*.
* **Tombol Fallback "Catat Manual"**: Panel darurat di samping feed kamera agar operator dapat mencatat kehadiran siswa secara manual apabila pencahayaan ekstrem menghambat deteksi kamera.



### 4. Manajemen Murid & Registrasi Dataset Wajah (`/daftar-murid`, `/:nis`, `/import`)

* **Tabel Master (`/daftar-murid`)**: Pencarian dengan *debounce* `300ms`, filter dropdown kelas aktif, pengurutan kolom (*sorting*), indikator badge status biometrik (`Wajah Terdaftar` vs `Belum Registrasi Wajah`), tombol ekspor `.csv`, serta perbaikan teks penghitung (`"Menampilkan X dari Y murid"`).
* **Detail & Registrasi Wajah (`/daftar-murid/:nis`)**:
* Form edit biodata murid (NIS, Nama Lengkap, Kelas, Jenis Kelamin, Status Aktif).
* **Guided Multi-Angle Face Capture**: Antarmuka pengambilan 3 sampel foto wajah melalui webcam (pose hadap depan, serong kiri, serong kanan) atau unggah file gambar (validasi format `.jpg/.png` dan ukuran maksimal) untuk dikirim ke backend.


* **Navigasi Berantai**: Tombol **"Simpan & Lanjut Murid Berikutnya"** yang otomatis membuka profil siswa berikutnya yang belum memiliki dataset wajah untuk mempercepat sesi pendataan massal di sekolah.


* **Import Massal (`/daftar-murid/import`)**: Unduh template `.csv`/`.xlsx`, area *drag-and-drop* unggah file, serta tabel *preview* yang menandai baris valid dan baris error (misal NIS duplikat atau kode kelas tidak terdaftar) sebelum dieksekusi.

### 5. Manajemen Kelas (`/kelas`)

* CRUD rombongan belajar (`Nama Kelas`, `Tingkat`, `Wali Kelas`, `Tahun Ajaran`) yang menjadi sumber data dinamis bagi seluruh dropdown filter kelas di dashboard, daftar murid, dan laporan.

### 6. Riwayat Harian & Rekapitulasi Laporan (`/history-presensi`, `/rekap-laporan`)

* **Riwayat Harian (`/history-presensi`)**:
* Filter rentang tanggal, kelas, dan status kehadiran; menggunakan React `key` unik (`${item.id}` atau `${item.nis}-${item.date}-${item.time}`); serta pagination aktif.
* **Modal Koreksi / Input Manual**: Memungkinkan admin mengubah status siswa menjadi **Izin**, **Sakit**, atau **Alpa** beserta catatan keterangan, dan otomatis melabeli metode pencatatan sebagai `"Input Manual (Admin)"`.


* **Matriks Rekapitulasi & Ekspor (`/rekap-laporan`)**:
* Tabel agregat per kelas berdasarkan periode bulan atau semester yang menampilkan rincian jumlah *Hadir Tepat Waktu*, *Terlambat*, *Sakit*, *Izin*, *Alpa*, dan *Persentase Kehadiran* tiap siswa.
* Widget **Pantauan Kedisiplinan** untuk menyoroti siswa dengan tingkat keterlambatan atau ketidakhadiran tinggi.
* **Ekspor & Cetak Dokumen**: Unduh rekap ke `.csv`/`.xlsx` serta cetak PDF dengan komponen `PrintHeader.jsx` berkop resmi **YPI Pondok Pesantren Madrasah Aliyah Sirnamiskin, Jl. Raya Kopo No.429-433, Bojongloa Kidul, Kota Bandung** dan blok tanda tangan Kepala Madrasah / Staf TU.





### 7. Pengaturan Sistem, Profil, & Panduan (`/pengaturan`, `/profil`, `/panduan`)

* **Tab Jam & Sesi Presensi**: Konfigurasi jam masuk resmi (default `07:00 WIB`), batas toleransi keterlambatan, dan opsi aktivasi sesi pemindaian pulang.
* **Tab Kalender Libur**: Penandaan tanggal libur nasional atau libur pesantren agar sistem tidak mencatat status **Alpa** pada hari non-aktif sekolah.
* **Tab Manajemen Pengguna**: CRUD akun untuk **Admin/TU** dan **Dewan Guru** beserta pengaturan status aktif akun.


* **Tab Log Aktivitas**: Riwayat audit lokal yang mencatat aksi perubahan status kehadiran manual, penghapusan data murid, atau perubahan jam masuk.
* **Profil & Panduan**: Halaman ubah kata sandi admin (`/profil`) dan panduan ringkas penggunaan dashboard (`/panduan`) yang selaras dengan dokumen *User Manual Book*.



---

## 4. Standar UI States, Aksesibilitas, & Cetak

* **Komponen State Global**:
* `TableSkeleton` & `CardSkeleton`: Placeholder animasi *pulse* saat memuat data dari API.
* `EmptyState`: Tampilan ilustrasi `lucide-react` dan tombol reset filter saat data kosong.
* `ToastContainer`: Notifikasi melayang otomatis (sukses `brand-light`, peringatan `warn-bg`, error merah lembut).
* `ConfirmDialog` & `ErrorBoundary`: Dialog konfirmasi sebelum penghapusan data dan pembungkus aplikasi agar runtime error tidak memunculkan layar putih kosong.


* **Aksesibilitas (A11y) & Keyboard UX**: Seluruh tombol ikon memiliki atribut `type="button"` dan `aria-label`; modal dan *mobile drawer* dapat ditutup dengan tombol `Escape` dan mengunci scroll layar belakang saat terbuka.
* **Aturan Cetak (`@media print`)**: Kelas utilitas `print:hidden` diterapkan pada `Navbar`, tombol filter, pagination, dan tombol aksi sehingga mode cetak browser langsung merender tabel laporan yang bersih.

---

## 5. Struktur Folder Frontend & Kontrak Integrasi (`src/`)

```text
sikece-dashboard/
├── .env.example                 # VITE_API_BASE_URL=http://localhost:8000/api
├── vercel.json                  # Rewrite SPA (/* -> /index.html) agar tidak 404 saat refresh
├── index.html
├── package.json
├── tailwind.config.js
├── vite.config.js               # Konfigurasi proxy dev server ke FastAPI
└── src/
    ├── main.jsx
    ├── App.jsx                  # Routing lengkap + ProtectedRoute + ErrorBoundary
    ├── index.css                # Tailwind directives + aturan @media print
    ├── context/
    │   ├── AuthContext.jsx      # Sesi login, role admin, & interceptor 401 auto-logout
    │   └── ToastContext.jsx     # Provider notifikasi toast global
    ├── services/
    │   └── api.js               # Lapisan HTTP client terpusat + fallback mock mode
    ├── utils/
    │   ├── attendanceUtils.js   # Kalkulasi Tepat Waktu vs Terlambat & getInitials() aman
    │   └── exportUtils.js       # Generator unduhan CSV/Excel & trigger window.print()
    ├── data/
    │   └── dummyData.js         # Data simulasi lengkap (murid, kelas, log, libur, audit)
    ├── components/
    │   ├── ui/
    │   │   ├── Modal.jsx
    │   │   ├── ConfirmDialog.jsx
    │   │   ├── Skeleton.jsx
    │   │   └── EmptyState.jsx
    │   ├── Avatar.jsx
    │   ├── Footer.jsx
    │   ├── Layout.jsx
    │   ├── Navbar.jsx           # Navigasi desktop 5 menu + mobile drawer + profil dropdown
    │   ├── PageHeader.jsx       # Breadcrumb dinamis + judul + aksi kanan
    │   ├── PrintHeader.jsx      # Kop surat resmi MA Sirnamiskin khusus @media print
    │   ├── StatCards.jsx        # 4 kartu metrik dengan sub-label dinamis
    │   └── StatusBadge.jsx      # Badge Tepat Waktu, Terlambat, Izin, Sakit, Alpa
    └── pages/
        ├── LoginAdmin.jsx
        ├── AdminDashboard.jsx
        ├── ScanPresensi.jsx
        ├── DaftarMurid.jsx
        ├── DetailMurid.jsx
        ├── ImportMurid.jsx
        ├── ManajemenKelas.jsx
        ├── HistoryPresensi.jsx
        ├── RekapLaporan.jsx
        ├── PengaturanSistem.jsx
        ├── ProfilAdmin.jsx
        ├── PanduanOperasional.jsx
        └── NotFound404.jsx

```

### Kontrak Endpoint API yang Disiapkan di `src/services/api.js`

* **Autentikasi**: `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/password`
* **Presensi & Kamera**: `POST /api/attendance/recognize` (payload `FormData` frame JPEG), `GET /api/attendance/today`, `GET /api/attendance/history`, `POST /api/attendance/manual`, `GET /api/attendance/recap`
* **Data Master**: `GET/POST /api/students`, `GET/PUT/DELETE /api/students/:nis`, `POST /api/students/:nis/faces`, `POST /api/students/import`, `GET/POST/PUT/DELETE /api/classes`
* **Pengaturan & Sistem**: `GET/PUT /api/settings`, `GET/POST/DELETE /api/holidays`, `GET/POST/PUT /api/users`, `GET /api/audit-logs`, `GET /api/health`

*(Catatan environment lokal Windows: jalankan `npm.cmd install` dan `npm.cmd run dev` di PowerShell apabila eksekusi skrip `npm.ps1` diblokir oleh Execution Policy.)*