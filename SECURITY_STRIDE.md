# Threat Modeling (STRIDE) — SIKECE Dashboard

Dokumen ini berisi pemodelan ancaman (**Threat Modeling**) menggunakan metodologi **STRIDE** untuk aplikasi **SIKECE (Sistem Identifikasi Kehadiran Cerdas Elektronik) — MA Sirnamiskin Bandung**.

> **Catatan Arsitektur (Tahap Pengembangan / Pentest Lab)**:
> Aplikasi berjalan dalam **Mode Simulasi Frontend (Option A)** menggunakan React + Vite, Web Crypto API (`crypto.subtle`), serta penyimpanan `localStorage` / `sessionStorage` sebagai substitusi sementara backend FastAPI. Dokumen ini mengidentifikasi seluruh aset, aktor, batas kepercayaan (*trust boundaries*), ancaman STRIDE, serta mitigasi yang telah diimplementasikan pada kode.

---

## 1. Aktor yang Terlibat

| ID Aktor | Nama Aktor | Peran & Deskripsi | Level Kepercayaan |
|---|---|---|---|
| **ACT-01** | **Admin (`Admin`)** | Kepala Staf TU & Admin SIKECE. Mengelola pengguna, pengaturan sistem, kalender libur, data murid, kelas, dan audit trail. | Tinggi (Clearance Level 3) |
| **ACT-02** | **Operator TU (`Operator TU`)** | Staf operasional presensi, registrasi dataset wajah, impor CSV murid, serta koreksi presensi pada jam operasional. | Menengah (Clearance Level 2) |
| **ACT-03** | **Guru / Wali Kelas (`Guru`)** | Memantau kehadiran dan rekap laporan **khusus kelas yang diampu** (`assignedClasses`, mis. `XI-IPA`). | Terbatas / Scoped (Clearance Level 1) |
| **ACT-04** | **Kiosk / Kamera Presensi** | Perangkat/halaman `/scan` yang menangkap frame wajah dan mengirimkannya untuk pengenalan wajah otomatis. | Terkendali (Memerlukan sesi Admin/Operator) |
| **ACT-05** | **Murid (Biometric Subject)** | Subjek pemilik data biodata (NIS, nama, no. HP orang tua) dan sampel biometrik wajah. Tidak memiliki akun login dashboard. | Tidak Terautentikasi (Subjek Data) |
| **ACT-06** | **External / Pentester** | Pihak penguji keamanan atau penyerang eksternal yang memiliki akses ke browser, jaringan lokal, atau DevTools. | Tidak Dipercaya (*Untrusted*) |

---

## 2. Data Flow Diagram (DFD) & Trust Boundaries

```mermaid
flowchart LR
    subgraph TB1["Trust Boundary 1: Client Browser (Untrusted Environment)"]
        User["Admin / Operator TU / Guru"]
        Kiosk["Kiosk Scan Kamera (/scan)"]
        UI["React SPA Dashboard & Security Center"]
        Policy["RBAC + ABAC Policy Engine"]
        Crypto["Web Crypto (AES-256-GCM, PBKDF2, HMAC-SHA256)"]
    end

    subgraph TB2["Trust Boundary 2: Identity & Token Exchange"]
        IdP["SIKECE OAuth 2.0 / OIDC IdP (/oauth/authorize)"]
        Callback["OAuth Callback & PKCE Verifier (/oauth/callback)"]
    end

    subgraph TB3["Trust Boundary 3: Persistent Client Storage"]
        LS_Data["localStorage: Students, Classes, Settings (Encrypted PII)"]
        LS_Audit["localStorage: Hash-Chained Audit Trail (SHA-256)"]
        SS_PKCE["sessionStorage: Ephemeral PKCE Verifier, State, Nonce"]
    end

    User -->|"1. Login / SSO PKCE"| IdP
    IdP -->|"2. Auth Code + State"| Callback
    Callback -->|"3. Exchange Code + code_verifier"| IdP
    IdP -->|"4. Signed JWT (id_token + access_token)"| UI
    Kiosk -->|"5. Scan Wajah"| UI
    UI -->|"6. Evaluate Role & Attributes"| Policy
    Policy -->|"7. Encrypt/Decrypt PII & Hash Password"| Crypto
    Crypto -->|"8. Read/Write"| LS_Data
    Policy -->|"9. Append ALLOW/DENY Event"| LS_Audit
    Callback -.->|"Verify PKCE & Nonce"| SS_PKCE
```

---

## 3. Matriks Ancaman STRIDE Lengkap

| ID | Kategori STRIDE | Aktor & Komponen Target | Skenario Ancaman (Attack Vector) | Dampak / Severity | Mitigasi yang Diimplementasikan | Status |
|---|---|---|---|---|---|---|
| **S-01** | **Spoofing** | ACT-06 / Login & OIDC | Penyerang menebak kredensial dengan *brute force* atau memalsukan `token` sesi tanpa tanda tangan kriptografi. | **High** | Hashing password **PBKDF2-HMAC-SHA256** (100.000 iterasi + salt), rate limiting login (maks. 5 percobaan gagal -> lockout 60 detik), dan token JWT ditandatangani **HMAC-SHA256** (`verifyJWT`). | Mitigated (Client-Sim) |
| **S-02** | **Spoofing** | ACT-06 / OAuth 2.0 Flow | Serangan CSRF pada redirect OAuth atau intersepsi *Authorization Code* oleh pihak ketiga. | **High** | Implementasi **PKCE (`S256`)** (`code_verifier` -> `code_challenge`), parameter **`state`** unik per sesi, dan **`nonce`** pada OIDC `id_token`. | Mitigated |
| **T-01** | **Tampering** | ACT-06 / `localStorage` Audit Log | Pentester memodifikasi atau menghapus entri log pada `localStorage` untuk menghilangkan jejak aksi ilegal. | **High** | **Tamper-Evident Hash-Chained Audit Trail**: setiap entri menyimpan `prevHash` dan `hash` SHA-256 dari konten + hash sebelumnya. Fitur *Verify Chain Integrity* langsung mendeteksi indeks log yang dimodifikasi. | Mitigated (Detectable) |
| **T-02** | **Tampering** | ACT-06 / Token JWT | Penyerang mengubah payload JWT (`role: "Guru"` menjadi `"Admin"`) di `localStorage`. | **Critical** | Verifikasi signature **HMAC-SHA256** dan claim `exp` pada `verifySession()` serta `oidcProvider`. Modifikasi payload tanpa secret menghasilkan invalid signature & sesi otomatis ditolak (`logout`). | Mitigated (Client-Sim) |
| **R-01** | **Repudiation** | ACT-01, ACT-02, ACT-03 | Aktor melakukan perubahan data murid, koreksi presensi manual, atau perubahan pengaturan lalu menyangkal perbuatannya. | **Medium** | Pencatatan otomatis ke Audit Trail untuk seluruh aksi sensitif & akses ditolak (`DENY`), mencakup `timestamp`, `actorId`, `actorName`, `actorRole`, `action`, `resource`, `decision`, dan `severity`. | Mitigated |
| **I-01** | **Information Disclosure** | ACT-05, ACT-06 / Data PII Murid & Settings | Kebocoran nomor telepon orang tua (`parentPhone`) dan `kioskPin` dalam bentuk plaintext di `localStorage`. | **High** | Enkripsi simetris **AES-256-GCM** dengan IV acak 12-byte (`enc:v1:<iv>:<cipher>`) untuk field sensitif (`parentPhone`, `kioskPin`) sebelum disimpan, serta *data masking* pada tampilan UI. | Mitigated |
| **I-02** | **Information Disclosure** | ACT-03 (`Guru`) / Data Lintas Kelas | Guru wali kelas `XI-IPA` mengakses biodata dan riwayat presensi murid dari kelas lain (`X-A`, `XII-IPS`). | **Medium** | **ABAC Scope Filtering** di `api.js` dan `accessControl.js`: Guru hanya dapat membaca data murid & riwayat kelas sesuai atribut `assignedClasses`. | Mitigated |
| **D-01** | **Denial of Service** | ACT-06 / Form Login & IdP | Spam percobaan login berulang-ulang untuk membebani proses autentikasi atau mengunci layanan. | **Medium** | Mekanisme **Rate Limiting & Lockout** per sesi browser (5 kali gagal -> blokir 60 detik dengan countdown timer) dan pencatatan event `CRITICAL`/`WARN` di audit log. | Mitigated |
| **E-01** | **Elevation of Privilege** | ACT-02 (`Operator TU`), ACT-03 (`Guru`) | Guru atau Operator mengakses `/pengaturan`, manajemen user, atau menghapus data murid dengan mengetik URL secara langsung. | **Critical** | **RBAC Route Guard** (`ProtectedRoute allowedRoles`), penyembunyian menu di `Navbar.jsx`, dan penegakan `evaluateAccess()` di lapisan service `api.js`. | Mitigated |
| **E-02** | **Elevation of Privilege** | ACT-02 (`Operator TU`) / Jam Non-Operasional | Operator TU melakukan koreksi presensi manual di luar jam sekolah (misal tengah malam) tanpa alasan/otorisasi. | **Medium** | **ABAC Environment Rule**: koreksi manual oleh `Operator TU` di luar jam `06:00–17:00` ditolak oleh policy engine kecuali disertai alasan override atau dilakukan oleh `Admin`. | Mitigated |

---

## 4. Ringkasan Kontrol Keamanan & Catatan Pentest

1. **RBAC + ABAC (`src/security/accessControl.js`)**: Menggabungkan izin berbasis peran (*Role*) dan atribut (*Subject.assignedClasses*, *Resource.className*, *Environment.hour*, *Subject.active*).
2. **OAuth 2.0 + OIDC (`src/security/oidcProvider.js`)**: Simulasi *Authorization Code Flow + PKCE (`S256`)* lengkap dengan *Consent Screen* (`/oauth/authorize`), *Callback* (`/oauth/callback`), `access_token`, dan `id_token`.
3. **Encryption & Hashing (`src/security/crypto.js`)**: Menggunakan `window.crypto.subtle` (PBKDF2-SHA256, AES-256-GCM, HMAC-SHA256, SHA-256).
4. **Batasan Mode Simulasi (Option A)**: Karena tidak ada backend server terpisah, key material kriptografi berada di sisi klien (browser). Dalam konteks *penetration testing*, kelompok penguji dapat menguji:
   - Bypass otorisasi rute & API melalui manipulasi role/token (akan terdeteksi oleh HMAC signature & `evaluateAccess`).
   - Manipulasi `localStorage` audit log (akan terdeteksi oleh **Verify Chain Integrity**).
   - Pengujian OAuth2 CSRF (`state`), PKCE verifier mismatch, dan reuse *Authorization Code*.
   - Pengujian *brute force* login (akan memicu rate limiter 5x percobaan).
   - Catatan celah bawaan client-side: penyerang yang memiliki akses penuh ke DevTools/JS runtime dapat membaca key material dari bundle JS — hal ini didokumentasikan sebagai temuan alami arsitektur *frontend-only* sebelum migrasi ke backend FastAPI.
