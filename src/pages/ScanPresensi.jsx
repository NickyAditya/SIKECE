import { useMemo, useState } from "react";
import { Camera, VideoOff, CheckCircle2, ShieldCheck } from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import StatCards from "../components/StatCards";
import Avatar from "../components/Avatar";
import {
  students,
  currentClass,
  getAttendanceSummary,
} from "../data/dummyData";

const steps = [
  {
    title: "Buka kamera",
    desc: "Siapkan perangkat kamera.",
  },
  {
    title: "Pindai wajah siswa",
    desc: "Arahkan wajah ke bingkai.",
  },
  {
    title: "Cek kehadiran",
    desc: "Nama masuk ke daftar hadir.",
  },
];

export default function ScanPresensi() {
  const [cameraOn, setCameraOn] = useState(false);

  const waiting = useMemo(() => students.filter((s) => !s.attended), []);
  const attended = useMemo(
    () => students.filter((s) => s.attended).sort((a, b) => (a.time < b.time ? 1 : -1)),
    []
  );
  const summary = getAttendanceSummary(students);
  const lastScan = attended[0];

  return (
    <Layout footerNote="Mockup statis · Data contoh">
      <PageHeader
        title="Scan Presensi"
        description="Satu pindai untuk memulai hari. Arahkan wajah ke kamera untuk presensi."
      />

      <StatCards summary={summary} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Camera card */}
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-brand-dark">Kamera presensi</h2>
            <span className="flex items-center gap-1.5 text-sm font-medium text-brand">
              <span className="h-2 w-2 rounded-full bg-brand" />
              {currentClass.session}
            </span>
          </div>
          <div className="mb-4 flex items-center gap-2 text-sm text-brand-dark/60">
            <span className="rounded-md bg-brand-light px-2 py-0.5 text-xs font-semibold text-brand-dark">
              {currentClass.name}
            </span>
            Tahun ajaran {currentClass.academicYear}
          </div>

          <div className="relative flex aspect-video flex-col items-center justify-center gap-3 rounded-xl bg-brand-dark text-white">
            {!cameraOn && (
              <span className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1 text-xs">
                <VideoOff size={14} />
                Kamera nonaktif
              </span>
            )}

            <div className="relative flex h-28 w-28 items-center justify-center">
              <span className="absolute left-0 top-0 h-6 w-6 border-l-2 border-t-2 border-brand-light rounded-tl-md" />
              <span className="absolute right-0 top-0 h-6 w-6 border-r-2 border-t-2 border-brand-light rounded-tr-md" />
              <span className="absolute bottom-0 left-0 h-6 w-6 border-b-2 border-l-2 border-brand-light rounded-bl-md" />
              <span className="absolute bottom-0 right-0 h-6 w-6 border-b-2 border-r-2 border-brand-light rounded-br-md" />
              <Camera size={30} className="text-white/80" />
            </div>

            <p className="text-lg font-semibold">Preview kamera</p>
            <p className="text-sm text-white/50">
              {cameraOn ? "Kamera aktif — menunggu wajah" : "Kamera belum diaktifkan"}
            </p>
            <p className="pb-2 text-sm text-white/40">
              Posisikan wajah murid di dalam bingkai
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <div>
              <p className="font-semibold text-brand-dark">Buka Kamera</p>
              <p className="text-sm text-brand-dark/50">
                Buka kamera untuk mulai memindai wajah murid.
              </p>
            </div>
            <button
              onClick={() => setCameraOn((v) => !v)}
              className="flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark"
            >
              <Camera size={16} />
              {cameraOn ? "Matikan Kamera" : "Buka Kamera"}
            </button>
          </div>

          <p className="mt-4 flex items-center gap-2 border-t border-brand-dark/10 pt-4 text-xs text-brand-dark/40">
            <ShieldCheck size={14} />
            Preview statis untuk mockup. Kamera tidak merekam atau menyimpan gambar.
          </p>

          {lastScan && (
            <div className="mt-6 flex items-center justify-between rounded-xl bg-brand-light px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white">
                  <CheckCircle2 size={18} />
                </span>
                <div>
                  <p className="text-xs font-bold tracking-wide text-brand-dark/60">
                    PRESENSI TERAKHIR
                  </p>
                  <p className="font-semibold text-brand-dark">
                    {lastScan.name} berhasil tercatat
                  </p>
                  <p className="text-sm text-brand-dark/50">
                    {lastScan.nis} · {currentClass.name} · Hadir tepat waktu
                  </p>
                </div>
              </div>
              <span className="text-sm font-semibold text-brand-dark/70">
                {lastScan.time} WIB
              </span>
            </div>
          )}

          <div className="mt-6">
            <p className="mb-3 font-semibold text-brand-dark">Presensi dalam 3 langkah</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {steps.map((step, i) => (
                <div key={step.title} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-light text-sm font-bold text-brand-dark">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-brand-dark">{step.title}</p>
                    <p className="text-xs text-brand-dark/50">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: waiting + attended */}
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl bg-white shadow-sm">
            <div className="flex items-center justify-between rounded-t-2xl bg-warn-bg px-5 py-3">
              <p className="font-semibold text-warn-text">Belum presensi</p>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-warn-text">
                {waiting.length} murid
              </span>
            </div>
            <ul className="divide-y divide-brand-dark/5">
              {waiting.map((s) => (
                <li key={s.nis} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={s.name} />
                    <div>
                      <p className="text-sm font-semibold text-brand-dark">{s.name}</p>
                      <p className="text-xs text-brand-dark/40">{s.nis}</p>
                    </div>
                  </div>
                  <span className="text-sm text-warn-text/80">Menunggu</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-white shadow-sm">
            <div className="flex items-center justify-between rounded-t-2xl bg-brand-light px-5 py-3">
              <p className="font-semibold text-brand-dark">Sudah presensi</p>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-brand-dark">
                {attended.length} murid
              </span>
            </div>
            <ul className="max-h-[420px] divide-y divide-brand-dark/5 overflow-y-auto">
              {attended.map((s) => (
                <li key={s.nis} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={s.name} />
                    <div>
                      <p className="text-sm font-semibold text-brand-dark">{s.name}</p>
                      <p className="text-xs text-brand-dark/40">{s.nis}</p>
                    </div>
                  </div>
                  <span className="flex items-center gap-1 text-sm font-medium text-brand-dark/60">
                    {s.time} WIB
                    <CheckCircle2 size={14} className="text-brand" />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </Layout>
  );
}
