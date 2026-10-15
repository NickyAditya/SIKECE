# SIKECE Dashboard — Frontend (React)

Scaffold React (Vite + Tailwind + React Router) untuk dashboard **Sistem Identifikasi
Kehadiran Cerdas Elektronik (SIKECE)**. Tahap ini masih memakai **data dummy**
(`src/data/dummyData.js`) — belum terhubung ke backend FastAPI.

## Menjalankan secara lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:5173`.

## Struktur folder

```
sikece-dashboard/
├── index.html
├── package.json
├── tailwind.config.js
├── postcss.config.js
├── vite.config.js
└── src/
    ├── main.jsx              # entry point + BrowserRouter
    ├── App.jsx                # definisi route (3 halaman)
    ├── index.css              # Tailwind + base styles
    ├── data/
    │   └── dummyData.js       # data dummy murid, kelas, ringkasan kehadiran
    ├── components/            # komponen yang dipakai berulang di banyak halaman
    │   ├── Avatar.jsx
    │   ├── Footer.jsx
    │   ├── Layout.jsx         # pembungkus Navbar + konten + Footer
    │   ├── Navbar.jsx
    │   ├── PageHeader.jsx     # breadcrumb + judul + tanggal
    │   ├── StatCards.jsx      # 4 kartu ringkasan (Total/Sudah/Belum/Kehadiran %)
    │   └── StatusBadge.jsx
    └── pages/
        ├── ScanPresensi.jsx     # route "/"
        ├── DaftarMurid.jsx      # route "/daftar-murid"
        └── HistoryPresensi.jsx  # route "/history-presensi"
```

## Langkah lanjutan (saat integrasi backend)

1. Ganti isi `src/data/dummyData.js` dengan pemanggilan API ke FastAPI
   (mis. buat `src/services/api.js` berisi fungsi `fetch`/`axios` ke endpoint
   `/api/students`, `/api/attendance/today`, `/api/attendance/history`).
2. `ScanPresensi.jsx` — sambungkan tombol "Buka Kamera" ke `navigator.mediaDevices.getUserMedia`,
   lalu kirim frame ke endpoint deteksi wajah (WebSocket atau POST periodik).
3. Tambahkan state management (React Query / Context) bila data mulai sering
   di-refetch dari banyak halaman.
4. Tambahkan halaman login (role admin/guru/wali kelas) sebelum rute lain.

## Palet warna (mengikuti mockup)

| Token | Hex | Pemakaian |
|---|---|---|
| `brand-dark` | `#173528` | Navbar, teks judul |
| `brand` | `#1F6B3D` | Tombol utama, ikon aktif |
| `brand-light` | `#E3F3D1` | Badge "sudah presensi", nav aktif |
| `brand-surface` | `#F2F5ED` | Background halaman |
| `warn-bg` / `warn-text` | `#FCEFD9` / `#B5790A` | Badge "belum presensi" |
