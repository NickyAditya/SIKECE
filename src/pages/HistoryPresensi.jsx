import { useMemo, useState } from "react";
import { Search, Download, CalendarDays, ChevronDown, QrCode, Info, ChevronLeft, ChevronRight } from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import StatCards from "../components/StatCards";
import Avatar from "../components/Avatar";
import StatusBadge from "../components/StatusBadge";
import {
  students,
  currentClass,
  getAttendanceSummary,
  getAttendanceHistory,
  jamMasukKelas,
} from "../data/dummyData";

export default function HistoryPresensi() {
  const [query, setQuery] = useState("");

  const summary = getAttendanceSummary(students);
  const history = useMemo(() => getAttendanceHistory(students), []);

  const filtered = useMemo(
    () =>
      history.filter(
        (s) =>
          s.name.toLowerCase().includes(query.toLowerCase()) ||
          s.nis.includes(query)
      ),
    [history, query]
  );

  return (
    <Layout footerNote="Mockup statis · Data contoh">
      <PageHeader
        title="History Presensi Murid"
        description="Seluruh catatan presensi tersimpan rapi. Telusuri kehadiran murid dengan mudah."
      />

      <StatCards summary={summary} />

      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-brand-dark">Catatan presensi</h2>
            <div className="mt-1 flex items-center gap-2 text-sm text-brand-dark/50">
              <span className="rounded-md bg-brand-light px-2 py-0.5 text-xs font-semibold text-brand-dark">
                {currentClass.name}
              </span>
              Tahun ajaran {currentClass.academicYear}
            </div>
          </div>
          <button className="flex items-center gap-2 rounded-xl border border-brand-dark/10 px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-surface">
            <Download size={16} />
            Ekspor presensi
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-brand-dark/10 px-3 py-2">
            <Search size={16} className="text-brand-dark/40" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama atau NIS murid..."
              className="w-full bg-transparent text-sm outline-none placeholder:text-brand-dark/40"
            />
          </div>

          <button className="flex items-center gap-2 rounded-xl border border-brand-dark/10 px-3 py-2 text-sm font-medium text-brand-dark">
            <CalendarDays size={16} className="text-brand-dark/40" />
            Semua tanggal
          </button>
          <button className="flex items-center gap-2 rounded-xl border border-brand-dark/10 px-3 py-2 text-sm font-medium text-brand-dark">
            Semua status
            <ChevronDown size={14} className="text-brand-dark/40" />
          </button>
          <button className="flex items-center gap-2 rounded-xl border border-brand-dark/10 px-3 py-2 text-sm font-medium text-brand-dark">
            {currentClass.name}
            <ChevronDown size={14} className="text-brand-dark/40" />
          </button>
        </div>

        <p className="mb-3 text-sm text-brand-dark/40">
          {filtered.length} catatan presensi · Seluruh tanggal · Terbaru lebih dahulu
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-brand-dark/10 text-brand-dark/50">
                <th className="py-3 pr-4 font-medium">No.</th>
                <th className="py-3 pr-4 font-medium">Nama murid / NIS</th>
                <th className="py-3 pr-4 font-medium">Tanggal</th>
                <th className="py-3 pr-4 font-medium">Jam presensi</th>
                <th className="py-3 pr-4 font-medium">Kelas</th>
                <th className="py-3 pr-4 font-medium">Metode</th>
                <th className="py-3 pr-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, idx) => (
                <tr key={s.nis} className="border-b border-brand-dark/5 last:border-0">
                  <td className="py-3 pr-4 text-brand-dark/50">
                    {String(idx + 1).padStart(2, "0")}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={s.name} />
                      <div>
                        <p className="font-semibold text-brand-dark">{s.name}</p>
                        <p className="text-xs text-brand-dark/40">{s.nis}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-brand-dark/70">{s.date}</td>
                  <td className="py-3 pr-4 text-brand-dark/70">{s.time} WIB</td>
                  <td className="py-3 pr-4 text-brand-dark/70">{s.class}</td>
                  <td className="py-3 pr-4 text-brand-dark/70">
                    <span className="flex items-center gap-1.5">
                      <QrCode size={14} className="text-brand-dark/40" />
                      {s.method}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge attended label={s.status} />
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-brand-dark/40">
                    Tidak ada catatan presensi yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <p className="text-sm text-brand-dark/40">
            Menampilkan seluruh {filtered.length} catatan presensi
          </p>
          <div className="flex items-center gap-1">
            <button className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-dark/10 text-brand-dark/40">
              <ChevronLeft size={16} />
            </button>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-sm font-semibold text-brand-dark">
              1
            </span>
            <button className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-dark/10 text-brand-dark/40">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <p className="mt-4 flex items-center gap-2 text-xs text-brand-dark/40">
        <Info size={14} />
        Jam masuk kelas {jamMasukKelas} WIB. Catatan ditampilkan setelah murid berhasil melakukan pemindaian kartu QR.
      </p>
    </Layout>
  );
}
