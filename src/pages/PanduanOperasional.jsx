import { Link } from "react-router-dom";
import {
  ScanFace,
  Camera,
  Users,
  ClipboardEdit,
  FileBarChart2,
  Lock,
  ArrowRight,
  BookOpenCheck,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";

const ADMIN_GUIDE_SECTIONS = [
  {
    step: "01",
    icon: Users,
    title: "Siapkan Data Kelas & Master Murid",
    desc: "Pastikan seluruh rombongan belajar telah terdaftar di menu Data Kelas, lalu tambahkan murid satu per satu atau unggah massal melalui menu Import CSV.",
    link: { to: "/daftar-murid", label: "Buka Daftar Murid" },
  },
  {
    step: "02",
    icon: Camera,
    title: "Registrasi 3 Pose Dataset Wajah",
    desc: "Buka detail tiap murid yang berstatus Belum Registrasi Wajah. Ambil 3 sampel foto (Hadap Depan, Serong Kiri, Serong Kanan) dalam pencahayaan merata, lalu klik 'Simpan & Lanjut Murid Berikutnya'.",
    link: { to: "/daftar-murid", label: "Kelola Dataset Wajah" },
  },
  {
    step: "03",
    icon: ScanFace,
    title: "Operasikan Layar Scan Presensi & Mode Kiosk",
    desc: "Pada jam masuk sekolah (default 07:00 WIB), buka menu Scan Presensi, pilih perangkat webcam, aktifkan Auto-Scan, dan klik Mode Kiosk agar layar fullscreen terkunci PIN Admin.",
    link: { to: "/scan", label: "Buka Scan Presensi" },
  },
  {
    step: "04",
    icon: ClipboardEdit,
    title: "Koreksi Manual Izin, Sakit, atau Kondisi Darurat",
    desc: "Jika siswa membawa surat izin/sakit atau terkendala pencahayaan ekstrem, Admin dapat mencatat kehadiran manual melalui tombol Catat Manual atau menu Riwayat Harian.",
    link: { to: "/history-presensi", label: "Buka Riwayat Harian" },
  },
  {
    step: "05",
    icon: FileBarChart2,
    title: "Rekapitulasi, Ekspor CSV & Cetak PDF Resmi",
    desc: "Di akhir pekan/bulan, buka menu Rekap Laporan untuk melihat persentase kehadiran per kelas, memantau kedisiplinan, mengunduh file Excel (.csv), atau mencetak laporan berkop resmi MA Sirnamiskin.",
    link: { to: "/rekap-laporan", label: "Buka Rekap Laporan" },
  },
];

const GURU_GUIDE_SECTIONS = [
  {
    step: "01",
    icon: LayoutDashboard,
    title: "Pantau Ringkasan & Persentase Kelas di Dashboard",
    desc: "Buka halaman Dashboard untuk melihat jumlah siswa hadir, terlambat, belum presensi, serta persentase kehadiran harian khusus kelas yang Anda ampu.",
    link: { to: "/dashboard", label: "Buka Dashboard" },
  },
  {
    step: "02",
    icon: ScanFace,
    title: "Pemindaian Wajah Murid Kelas Ampuan",
    desc: "Buka menu Scan Presensi untuk mengaktifkan kamera Face Recognition, menjalankan Auto-Scan, Simulasi Scan, atau Catat Manual darurat khusus murid di kelas ampuan Anda.",
    link: { to: "/scan", label: "Buka Scan Presensi" },
  },
  {
    step: "03",
    icon: Users,
    title: "Cek Daftar Murid & Riwayat Individu",
    desc: "Buka menu Daftar Murid untuk mencari siswa di kelas Anda, memeriksa status dataset wajah, melihat riwayat presensi individu, atau mengunduh daftar siswa ke file CSV.",
    link: { to: "/daftar-murid", label: "Buka Daftar Murid" },
  },
  {
    step: "04",
    icon: ClipboardEdit,
    title: "Catat Izin, Sakit, atau Koreksi Kehadiran Manual",
    desc: "Apabila siswa kelas Anda membawa surat izin/sakit atau berhalangan hadir, perbarui status presensinya melalui aksi cepat di Dashboard atau menu Riwayat Harian.",
    link: { to: "/history-presensi", label: "Buka Riwayat Harian" },
  },
  {
    step: "05",
    icon: FileBarChart2,
    title: "Unduh Rekap CSV & Cetak Laporan PDF Resmi",
    desc: "Buka menu Rekap Laporan untuk melihat rekapitulasi bulanan atau semester kelas Anda, memantau kedisiplinan siswa, mengekspor CSV, dan mencetak PDF berkop resmi MA Sirnamiskin.",
    link: { to: "/rekap-laporan", label: "Buka Rekap Laporan" },
  },
];

export default function PanduanOperasional() {
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin";
  const sections = isAdmin ? ADMIN_GUIDE_SECTIONS : GURU_GUIDE_SECTIONS;

  return (
    <Layout footerNote="Panduan Operasional · Selaras dengan User Manual Book SIKECE">
      <PageHeader
        title="Panduan Operasional SIKECE"
        description={
          isAdmin
            ? "Ringkasan alur kerja harian bagi Admin Tata Usaha MA Sirnamiskin Bandung."
            : `Panduan singkat pemantauan dan rekap kehadiran bagi Guru/Wali Kelas (${(
                user?.assignedClasses || []
              ).join(", ")}).`
        }
        breadcrumbs={[
          { label: "SIKECE", to: "/dashboard" },
          { label: "Panduan Sistem" },
        ]}
      />

      <div className="mb-6 rounded-xl border border-brand/20 bg-brand-light/70 p-5 text-brand-dark">
        <div className="flex items-start gap-3">
          <BookOpenCheck size={22} className="mt-0.5 shrink-0 text-brand" />
          <div>
            <h2 className="text-sm font-bold">
              {isAdmin
                ? "Tips Akurasi Face Recognition (≥ 90%)"
                : "Informasi Akses Wali Kelas"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-brand-dark/80">
              {isAdmin
                ? "Letakkan kamera setinggi wajah siswa dengan sumber cahaya di depan wajah (hindari membelakangi jendela terang). Jarak ideal pemindaian adalah 50–90 cm dari lensa kamera. Sistem otomatis menerapkan jeda 5 detik anti-duplikasi untuk setiap siswa."
                : "Akun Guru dapat memindai wajah murid, melihat data siswa, riwayat harian, dan rekap laporan secara otomatis terbatas pada kelas ampuan Anda. Jika terdapat perubahan biodata murid atau pembaruan foto dataset wajah, silakan hubungi Admin Tata Usaha."}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {sections.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.step}
              className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-light text-brand">
                    <Icon size={20} />
                  </span>
                  <span className="font-mono text-xs font-bold text-brand-dark/35">
                    LANGKAH {item.step}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-bold text-brand-dark">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-brand-dark/70">
                  {item.desc}
                </p>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <Link
                  to={item.link.to}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline"
                >
                  {item.link.label}
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          );
        })}

        {/* Kartu Referensi Khusus Role */}
        {isAdmin ? (
          <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-brand-dark p-5 text-white shadow-sm">
            <div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-brand-light">
                <Lock size={20} />
              </span>
              <h3 className="mt-3 text-base font-bold">Keamanan Mode Kiosk</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                Mode Fullscreen Kiosk melindungi menu administrasi saat
                perangkat diletakkan di meja piket atau gerbang madrasah. PIN
                default adalah{" "}
                <strong className="text-brand-light">1234</strong> dan dapat
                diubah sewaktu-waktu di halaman Pengaturan Sistem.
              </p>
            </div>
            <div className="mt-4 border-t border-white/10 pt-3">
              <Link
                to="/pengaturan"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-light hover:underline"
              >
                Ubah PIN & Jam Masuk
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-brand-dark p-5 text-white shadow-sm">
            <div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-brand-light">
                <ShieldCheck size={20} />
              </span>
              <h3 className="mt-3 text-base font-bold">Keamanan Akun Guru</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                Pastikan Anda keluar (Logout) setelah selesai menggunakan
                perangkat bersama di ruang guru, dan ubah kata sandi secara
                berkala melalui halaman Profil Saya.
              </p>
            </div>
            <div className="mt-4 border-t border-white/10 pt-3">
              <Link
                to="/profil"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-light hover:underline"
              >
                Buka Profil Saya
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
