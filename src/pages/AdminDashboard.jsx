import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ScanFace,
  ArrowRight,
  UserCheck,
  ClipboardEdit,
  Camera,
  RefreshCw,
  FileBarChart2,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import StatCards from "../components/StatCards";
import Avatar from "../components/Avatar";
import StatusBadge from "../components/StatusBadge";
import Modal from "../components/ui/Modal";
import { CardSkeleton, TableSkeleton } from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import { attendanceApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getTodayISO, getCurrentTimeWIB } from "../utils/attendanceUtils";

function rateBadgeClass(rate) {
  if (rate >= 85) return "bg-brand-light text-brand-dark";
  if (rate >= 70) return "bg-warn-bg text-warn-text";
  return "bg-red-50 text-red-700";
}

export default function AdminDashboard() {
  const { user, can } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [manualStatus, setManualStatus] = useState("Izin");
  const [manualNote, setManualNote] = useState("");
  const [savingManual, setSavingManual] = useState(false);

  const canScan = can("scan:operate").allowed;
  const canManageFaces = can("students:faces").allowed;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const ov = await attendanceApi.getDashboardOverview();
      setOverview(ov);
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal memuat dashboard",
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openQuickManual = (student) => {
    setSelectedStudent(student);
    setManualStatus("Tepat Waktu");
    setManualNote("");
  };

  const handleSaveQuickManual = async (e) => {
    e.preventDefault();
    if (!selectedStudent) return;
    setSavingManual(true);
    try {
      await attendanceApi.recordManual({
        nis: selectedStudent.nis,
        date: getTodayISO(0),
        time: getCurrentTimeWIB(),
        status: manualStatus,
        note: manualNote,
      });
      showToast({
        type: "success",
        title: "Presensi Dicatat",
        message: `${selectedStudent.name} berhasil diperbarui menjadi ${manualStatus}.`,
      });
      setSelectedStudent(null);
      loadData();
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal mencatat presensi",
        message: err.message,
      });
    } finally {
      setSavingManual(false);
    }
  };

  const scopeLabel =
    user?.role === "Guru"
      ? `Kelas ampuan: ${(user.assignedClasses || []).join(", ")}`
      : `${overview?.classes?.length || 0} kelas aktif · TA ${overview?.settings?.academicYear || "2026/2027"}`;

  const classSummaries = overview?.classSummaries || [];
  const totalSummary = overview?.summary;

  return (
    <Layout footerNote="SIKECE · Ringkasan & Persentase Kehadiran Harian">
      <PageHeader
        title="Dashboard Presensi"
        description={
          user?.role === "Guru"
            ? `Ringkasan rekap dan persentase kehadiran harian siswa kelas ${(user.assignedClasses || []).join(", ")}.`
            : "Ringkasan rekap kehadiran dan persentase presensi harian seluruh kelas MA Sirnamiskin."
        }
        breadcrumbs={[
          { label: "SIKECE", to: "/dashboard" },
          { label: "Dashboard" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Muat ulang data dashboard"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-sm font-semibold text-brand-dark shadow-sm transition-colors hover:bg-brand-surface"
            >
              <RefreshCw size={15} />
              <span className="hidden sm:inline">Muat Ulang</span>
            </button>
            {canScan && (
              <Link
                to="/scan"
                className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark"
              >
                <ScanFace size={16} />
                Mulai Scan Wajah
              </Link>
            )}
          </div>
        }
      />

      {loading || !overview ? (
        <>
          <CardSkeleton />
          <TableSkeleton rows={5} cols={6} />
        </>
      ) : (
        <div className="space-y-6">
          {/* 1. 4 Kartu StatCards Utama */}
          <StatCards summary={totalSummary} scopeLabel={scopeLabel} />

          {/* 2. Tabel Ringkas Rekap & Persentase Kehadiran per Kelas Hari Ini */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-brand-dark">
                  Rekap & Persentase Kehadiran per Kelas Hari Ini
                </h2>
                <p className="text-xs text-brand-dark/55">
                  Jam masuk resmi {overview.settings.jamMasuk} WIB (toleransi{" "}
                  {overview.settings.toleransiMenit} menit) · Tahun Ajaran{" "}
                  {overview.settings.academicYear}
                </p>
              </div>
              <Link
                to="/rekap-laporan"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-brand-dark transition-colors hover:bg-brand-surface"
              >
                <FileBarChart2 size={14} className="text-brand" />
                Lihat Rekap Lengkap
                <ArrowRight size={13} />
              </Link>
            </div>

            {classSummaries.length === 0 ? (
              <EmptyState
                icon={FileBarChart2}
                title="Belum ada data kelas"
                description="Data rombongan belajar belum tersedia untuk ditampilkan."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-brand-dark text-xs uppercase tracking-wider text-white">
                      <th className="rounded-tl-lg px-3.5 py-3 font-semibold">Kelas</th>
                      <th className="px-3.5 py-3 font-semibold">Wali Kelas</th>
                      <th className="px-3.5 py-3 text-center font-semibold">Total Murid</th>
                      <th className="px-3.5 py-3 text-center font-semibold">Hadir</th>
                      <th className="px-3.5 py-3 text-center font-semibold">Terlambat</th>
                      <th className="px-3.5 py-3 text-center font-semibold">Izin/Sakit/Alpa</th>
                      <th className="px-3.5 py-3 text-center font-semibold">Belum Absen</th>
                      <th className="rounded-tr-lg px-3.5 py-3 text-right font-semibold">
                        Persentase (%)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classSummaries.map((row) => (
                      <tr key={row.id} className="hover:bg-brand-surface/40">
                        <td className="px-3.5 py-3 font-bold text-brand-dark">
                          {row.className}
                        </td>
                        <td className="px-3.5 py-3 text-brand-dark/75">
                          {row.homeroomTeacher}
                        </td>
                        <td className="px-3.5 py-3 text-center font-semibold text-brand-dark">
                          {row.total}
                        </td>
                        <td className="px-3.5 py-3 text-center font-semibold text-brand">
                          {row.attended}
                        </td>
                        <td className="px-3.5 py-3 text-center font-semibold text-warn-text">
                          {row.late}
                        </td>
                        <td className="px-3.5 py-3 text-center text-brand-dark/75">
                          {row.absentExcused}
                        </td>
                        <td className="px-3.5 py-3 text-center font-semibold text-brand-dark/70">
                          {row.pending}
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${rateBadgeClass(
                              row.rate
                            )}`}
                          >
                            {Number(row.rate).toFixed(1).replace(".", ",")}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-brand-surface/70 font-bold text-brand-dark">
                      <td className="rounded-bl-lg px-3.5 py-3" colSpan={2}>
                        Total Keseluruhan ({classSummaries.length} kelas)
                      </td>
                      <td className="px-3.5 py-3 text-center">{totalSummary.total}</td>
                      <td className="px-3.5 py-3 text-center text-brand">
                        {totalSummary.attended}
                      </td>
                      <td className="px-3.5 py-3 text-center text-warn-text">
                        {totalSummary.late}
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        {totalSummary.izin + totalSummary.sakit + totalSummary.alpa}
                      </td>
                      <td className="px-3.5 py-3 text-center">{totalSummary.pending}</td>
                      <td className="rounded-br-lg px-3.5 py-3 text-right">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${rateBadgeClass(
                            totalSummary.rate
                          )}`}
                        >
                          {Number(totalSummary.rate).toFixed(1).replace(".", ",")}%
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* 3 & 4. Daftar Murid Belum Presensi + Presensi Masuk Terbaru */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_1fr]">
            {/* Murid Belum Presensi Hari Ini */}
            <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-base font-bold text-brand-dark">
                    Murid Belum Presensi Hari Ini
                  </h2>
                  <p className="text-xs text-brand-dark/55">
                    Catat status Izin, Sakit, Alpa, atau kehadiran manual secara cepat.
                  </p>
                </div>
                <span className="rounded-full bg-warn-bg px-3 py-1 text-xs font-bold text-warn-text">
                  {overview.waitingStudents.length} murid
                </span>
              </div>

              {overview.waitingStudents.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={UserCheck}
                    title="Semua murid sudah tercatat!"
                    description="Seluruh murid aktif telah memiliki catatan kehadiran pada hari ini."
                  />
                </div>
              ) : (
                <ul className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
                  {overview.waitingStudents.map((student) => (
                    <li
                      key={student.nis}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar name={student.name} />
                        <div>
                          <p className="text-sm font-semibold text-brand-dark">
                            {student.name}
                          </p>
                          <p className="text-xs text-brand-dark/55">
                            {student.nis} · Kelas {student.className}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {canManageFaces && student.faceStatus !== "registered" && (
                          <Link
                            to={`/daftar-murid/${student.nis}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-warn-bg px-2.5 py-1.5 text-xs font-semibold text-warn-text hover:opacity-90"
                          >
                            <Camera size={13} />
                            Foto Wajah
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => openQuickManual(student)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-brand-dark transition-colors hover:bg-brand-surface"
                        >
                          <ClipboardEdit size={13} className="text-brand" />
                          Catat Status
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Presensi Masuk Terbaru */}
            <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-base font-bold text-brand-dark">
                    Presensi Masuk Terbaru
                  </h2>
                  <p className="text-xs text-brand-dark/55">
                    Siswa yang baru saja tercatat hari ini
                  </p>
                </div>
                <Link
                  to="/history-presensi"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  Lihat semua <ArrowRight size={13} />
                </Link>
              </div>

              {overview.todayRecords.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={UserCheck}
                    title="Belum ada presensi masuk"
                    description="Catatan kehadiran hari ini akan muncul di sini."
                  />
                </div>
              ) : (
                <ul className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
                  {overview.todayRecords.slice(0, 10).map((rec) => (
                    <li
                      key={rec.id}
                      className="flex items-center justify-between gap-2 px-5 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={rec.name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-brand-dark">
                            {rec.name}
                          </p>
                          <p className="text-xs text-brand-dark/50">
                            {rec.className} · {rec.time} WIB
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={rec.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Koreksi Cepat dari Dashboard */}
      <Modal
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title="Catat Status Presensi Manual"
        description={
          selectedStudent
            ? `${selectedStudent.name} (${selectedStudent.nis}) · Kelas ${selectedStudent.className}`
            : ""
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSelectedStudent(null)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-surface"
            >
              Batal
            </button>
            <button
              type="submit"
              form="quick-manual-form"
              disabled={savingManual}
              className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {savingManual ? "Menyimpan..." : "Simpan Status"}
            </button>
          </>
        }
      >
        <form id="quick-manual-form" onSubmit={handleSaveQuickManual} className="space-y-4">
          <div>
            <label
              htmlFor="quick-status"
              className="mb-1.5 block text-xs font-semibold text-brand-dark"
            >
              Status Kehadiran
            </label>
            <select
              id="quick-status"
              value={manualStatus}
              onChange={(e) => setManualStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-brand-dark outline-none focus:border-brand"
            >
              <option value="Tepat Waktu">Hadir (Tepat Waktu)</option>
              <option value="Terlambat">Hadir (Terlambat)</option>
              <option value="Izin">Izin</option>
              <option value="Sakit">Sakit</option>
              <option value="Alpa">Alpa</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="quick-note"
              className="mb-1.5 block text-xs font-semibold text-brand-dark"
            >
              Keterangan (Opsional)
            </label>
            <textarea
              id="quick-note"
              rows={3}
              value={manualNote}
              onChange={(e) => setManualNote(e.target.value)}
              placeholder="Contoh: Surat izin orang tua / kendala pencahayaan kamera"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
            />
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
