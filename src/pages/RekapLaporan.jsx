import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Download,
  Printer,
  AlertTriangle,
  FileBarChart2,
  ExternalLink,
  Users,
  CalendarDays,
  UserCheck,
  UserX,
  TrendingUp,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import PrintHeader, { PrintSignatureBlock } from "../components/PrintHeader";
import Avatar from "../components/Avatar";
import EmptyState from "../components/ui/EmptyState";
import { TableSkeleton } from "../components/ui/Skeleton";
import { attendanceApi, classesApi, settingsApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { exportToCSV, triggerPrintReport } from "../utils/exportUtils";
import { getTodayISO } from "../utils/attendanceUtils";

export default function RekapLaporan() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isGuru = user?.role === "Guru";

  const currentMonth = getTodayISO(0).slice(0, 7);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [settings, setSettings] = useState(null);
  const [recap, setRecap] = useState(null);

  const [classFilter, setClassFilter] = useState("Semua Kelas");
  const [period, setPeriod] = useState("bulan");
  const [month, setMonth] = useState(currentMonth);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cls, cfg, rep] = await Promise.all([
        classesApi.getAll(),
        settingsApi.getSettings(),
        attendanceApi.getRecap({ className: classFilter, period, month }),
      ]);
      setClasses(cls);
      setSettings(cfg);
      setRecap(rep);
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal memuat rekap laporan",
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [classFilter, period, month, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Ringkasan agregat periode untuk Kartu Ringkasan Periode
  const periodSummary = useMemo(() => {
    const rows = recap?.rows || [];
    const totalStudents = rows.length;
    const effectiveDays = recap?.effectiveDays || 0;
    const totalOnTime = rows.reduce((acc, r) => acc + r.onTime, 0);
    const totalLate = rows.reduce((acc, r) => acc + r.late, 0);
    const totalPresent = totalOnTime + totalLate;
    const totalSakit = rows.reduce((acc, r) => acc + r.sakit, 0);
    const totalIzin = rows.reduce((acc, r) => acc + r.izin, 0);
    const totalAlpa = rows.reduce((acc, r) => acc + r.alpa, 0);
    const totalAbsent = totalSakit + totalIzin + totalAlpa;
    const avgPercentage =
      totalStudents === 0
        ? 0
        : Math.round(
            (rows.reduce((acc, r) => acc + r.percentage, 0) / totalStudents) * 10
          ) / 10;

    return {
      totalStudents,
      effectiveDays,
      totalOnTime,
      totalLate,
      totalPresent,
      totalSakit,
      totalIzin,
      totalAlpa,
      totalAbsent,
      avgPercentage,
    };
  }, [recap]);

  const handleExportCSV = () => {
    if (!recap) return;
    const headers = [
      "No",
      "NIS",
      "Nama Murid",
      "Kelas",
      "Tepat Waktu",
      "Terlambat",
      "Total Hadir",
      "Sakit",
      "Izin",
      "Alpa",
      "Persentase Kehadiran (%)",
    ];
    const rows = recap.rows.map((r, i) => [
      i + 1,
      r.nis,
      r.name,
      r.className,
      r.onTime,
      r.late,
      r.hadir,
      r.sakit,
      r.izin,
      r.alpa,
      `${r.percentage.toFixed(1)}%`,
    ]);
    const suffix = period === "bulan" ? month : `semester-${settings?.semester || "aktif"}`;
    exportToCSV(`rekap-presensi-${classFilter}-${suffix}.csv`, headers, rows);
    showToast({
      type: "success",
      title: "Laporan CSV Diunduh",
      message: `Rekapitulasi ${rows.length} siswa siap dibuka di Microsoft Excel.`,
    });
  };

  const handlePrint = () => {
    triggerPrintReport();
  };

  const subtitlePrint = `Kelas: ${classFilter} · Periode: ${
    period === "bulan"
      ? `Bulan ${month}`
      : `Semester ${settings?.semester || "Ganjil"} TA ${settings?.academicYear || "2026/2027"}`
  } · Hari Efektif Tercatat: ${recap?.effectiveDays || 0} hari · Rata-rata Kehadiran: ${periodSummary.avgPercentage
    .toFixed(1)
    .replace(".", ",")}%`;

  return (
    <Layout footerNote="Rekapitulasi Laporan · Siap Ekspor CSV & Cetak Kop Resmi">
      {/* Kop Surat Khusus Cetak (@media print) */}
      <PrintHeader
        reportTitle="LAPORAN REKAPITULASI KEHADIRAN SISWA"
        subtitle={subtitlePrint}
      />

      <PageHeader
        title="Rekapitulasi Laporan"
        description="Matriks kehadiran siswa per kelas berdasarkan bulan atau semester, persentase kehadiran, pantauan kedisiplinan, ekspor CSV, dan cetak PDF berkop resmi."
        breadcrumbs={[
          { label: "SIKECE", to: "/dashboard" },
          { label: "Presensi" },
          { label: "Rekap Laporan" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-2 text-sm font-semibold text-brand-dark shadow-sm transition-colors hover:bg-brand-surface"
            >
              <Download size={15} />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark"
            >
              <Printer size={15} />
              Cetak PDF Resmi
            </button>
          </div>
        }
      />

      {/* Filter Periode & Kelas (tersembunyi saat cetak) */}
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm print:hidden">
        <div className="flex items-center gap-2">
          <label
            htmlFor="recap-class"
            className="text-xs font-semibold text-brand-dark/65"
          >
            Kelas:
          </label>
          <select
            id="recap-class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-brand-dark outline-none focus:border-brand"
          >
            <option value="Semua Kelas">
              {isGuru ? "Semua Kelas Ampuan" : "Semua Kelas"}
            </option>
            {classes.map((c) => (
              <option key={c.id} value={c.name}>
                Kelas {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="recap-period"
            className="text-xs font-semibold text-brand-dark/65"
          >
            Periode:
          </label>
          <select
            id="recap-period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-brand-dark outline-none focus:border-brand"
          >
            <option value="bulan">Bulanan</option>
            <option value="semester">Semester Aktif</option>
          </select>
        </div>

        {period === "bulan" && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="recap-month"
              className="text-xs font-semibold text-brand-dark/65"
            >
              Bulan:
            </label>
            <input
              id="recap-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-brand-dark outline-none focus:border-brand"
            />
          </div>
        )}

        {recap && (
          <span className="ml-auto rounded-full bg-brand-surface px-3 py-1 text-xs font-semibold text-brand-dark">
            Hari efektif tercatat: {recap.effectiveDays} hari
          </span>
        )}
      </div>

      {loading || !recap ? (
        <TableSkeleton rows={8} cols={10} />
      ) : (
        <div className="space-y-6">
          {/* Kartu Ringkasan Periode */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5 print:hidden">
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2.5 text-brand-dark/65">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
                  <Users size={16} />
                </span>
                <span className="text-xs font-semibold">Total Murid</span>
              </div>
              <p className="mt-2.5 text-2xl font-extrabold text-brand-dark">
                {periodSummary.totalStudents}
              </p>
              <p className="mt-0.5 text-[11px] text-brand-dark/55">
                {classFilter === "Semua Kelas" ? `${classes.length} kelas aktif` : `Kelas ${classFilter}`}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2.5 text-brand-dark/65">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
                  <CalendarDays size={16} />
                </span>
                <span className="text-xs font-semibold">Hari Efektif</span>
              </div>
              <p className="mt-2.5 text-2xl font-extrabold text-brand-dark">
                {periodSummary.effectiveDays}
              </p>
              <p className="mt-0.5 text-[11px] text-brand-dark/55">
                Hari sekolah tercatat
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2.5 text-brand-dark/65">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
                  <UserCheck size={16} />
                </span>
                <span className="text-xs font-semibold">Total Kehadiran</span>
              </div>
              <p className="mt-2.5 text-2xl font-extrabold text-brand">
                {periodSummary.totalPresent}
              </p>
              <p className="mt-0.5 text-[11px] text-brand-dark/55">
                {periodSummary.totalOnTime} tepat waktu · {periodSummary.totalLate} terlambat
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2.5 text-brand-dark/65">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warn-bg text-warn-text">
                  <UserX size={16} />
                </span>
                <span className="text-xs font-semibold">Ketidakhadiran</span>
              </div>
              <p className="mt-2.5 text-2xl font-extrabold text-brand-dark">
                {periodSummary.totalAbsent}
              </p>
              <p className="mt-0.5 text-[11px] text-brand-dark/55">
                {periodSummary.totalSakit} sakit · {periodSummary.totalIzin} izin · {periodSummary.totalAlpa} alpa
              </p>
            </div>

            <div className="rounded-xl border border-brand-dark bg-brand-dark p-4 text-white shadow-sm">
              <div className="flex items-center gap-2.5 text-white/80">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-brand-light">
                  <TrendingUp size={16} />
                </span>
                <span className="text-xs font-semibold">Rata-Rata Kehadiran</span>
              </div>
              <p className="mt-2.5 text-2xl font-extrabold">
                {periodSummary.avgPercentage.toFixed(1).replace(".", ",")}%
              </p>
              <p className="mt-0.5 text-[11px] text-white/70">
                Periode {period === "bulan" ? month : `Semester ${settings?.semester || "Ganjil"}`}
              </p>
            </div>
          </div>

          {/* Widget Pantauan Kedisiplinan (disembunyikan saat cetak) */}
          {recap.disciplinaryWatch.length > 0 && (
            <div className="rounded-xl border border-warn-text/20 bg-warn-bg/60 p-5 print:hidden">
              <div className="mb-3 flex items-center gap-2 text-warn-text">
                <AlertTriangle size={18} />
                <h2 className="text-sm font-bold">
                  Pantauan Kedisiplinan ({recap.disciplinaryWatch.length} siswa perlu perhatian)
                </h2>
              </div>
              <p className="mb-3 text-xs text-brand-dark/70">
                Siswa berikut tercatat memiliki keterlambatan berulang (≥ 2 kali) atau ketidakhadiran tanpa keterangan (Alpa ≥ 1 kali) pada periode terpilih.
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {recap.disciplinaryWatch.map((stu) => (
                  <div
                    key={stu.nis}
                    className="flex items-center justify-between rounded-xl border border-warn-text/15 bg-white px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-brand-dark">
                        {stu.name}
                      </p>
                      <p className="text-xs text-brand-dark/60">
                        {stu.className} ·{" "}
                        <span className="font-semibold text-warn-text">
                          {stu.late} terlambat
                        </span>{" "}
                        ·{" "}
                        <span className="font-semibold text-red-600">
                          {stu.alpa} alpa
                        </span>
                      </p>
                    </div>
                    <Link
                      to={`/daftar-murid/${stu.nis}`}
                      aria-label={`Lihat profil ${stu.name}`}
                      className="rounded-lg p-1.5 text-brand-dark/50 hover:bg-brand-surface hover:text-brand"
                    >
                      <ExternalLink size={15} />
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tabel Matriks Rekapitulasi */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm print:border-0 print:p-0 print:shadow-none sm:p-6">
            <div className="mb-4 flex items-center justify-between print:hidden">
              <h2 className="text-lg font-bold text-brand-dark">
                Matriks Kehadiran Siswa ({recap.rows.length} siswa)
              </h2>
            </div>

            {recap.rows.length === 0 ? (
              <EmptyState
                icon={FileBarChart2}
                title="Data rekapitulasi kosong"
                description="Tidak ada data siswa pada kelas atau periode yang dipilih."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-brand-dark text-xs uppercase tracking-wider text-white">
                      <th className="rounded-tl-lg px-3 py-3 font-semibold print:rounded-none">
                        No
                      </th>
                      <th className="px-3 py-3 font-semibold">NIS</th>
                      <th className="px-3 py-3 font-semibold">Nama Murid</th>
                      <th className="px-3 py-3 font-semibold">Kelas</th>
                      <th className="px-3 py-3 text-center font-semibold">
                        Tepat Waktu
                      </th>
                      <th className="px-3 py-3 text-center font-semibold">
                        Terlambat
                      </th>
                      <th className="px-3 py-3 text-center font-semibold">
                        Total Hadir
                      </th>
                      <th className="px-3 py-3 text-center font-semibold">Sakit</th>
                      <th className="px-3 py-3 text-center font-semibold">Izin</th>
                      <th className="px-3 py-3 text-center font-semibold">Alpa</th>
                      <th className="rounded-tr-lg px-3 py-3 text-right font-semibold print:rounded-none">
                        Persentase (%)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recap.rows.map((row, idx) => (
                      <tr key={row.nis} className="hover:bg-brand-surface/40">
                        <td className="px-3 py-3 text-brand-dark/60">
                          {String(idx + 1).padStart(2, "0")}
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-brand-dark/75">
                          {row.nis}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="print:hidden">
                              <Avatar name={row.name} size="sm" />
                            </span>
                            <span className="font-semibold text-brand-dark">
                              {row.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-brand-dark/80">{row.className}</td>
                        <td className="px-3 py-3 text-center font-semibold text-brand">
                          {row.onTime}
                        </td>
                        <td className="px-3 py-3 text-center font-semibold text-warn-text">
                          {row.late}
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-brand-dark">
                          {row.hadir}
                        </td>
                        <td className="px-3 py-3 text-center text-brand-dark/75">
                          {row.sakit}
                        </td>
                        <td className="px-3 py-3 text-center text-brand-dark/75">
                          {row.izin}
                        </td>
                        <td className="px-3 py-3 text-center font-semibold text-red-600">
                          {row.alpa}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              row.percentage >= 85
                                ? "bg-brand-light text-brand-dark"
                                : row.percentage >= 70
                                ? "bg-warn-bg text-warn-text"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {row.percentage.toFixed(1).replace(".", ",")}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Blok Tanda Tangan Resmi Khusus Cetak */}
      <PrintSignatureBlock />
    </Layout>
  );
}
