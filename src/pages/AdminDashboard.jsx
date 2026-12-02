import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ScanFace,
  Server,
  Cpu,
  Clock,
  ArrowRight,
  UserCheck,
  AlertCircle,
  ClipboardEdit,
  Camera,
  RefreshCw,
  ShieldAlert,
  Radio,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import StatCards from "../components/StatCards";
import Avatar from "../components/Avatar";
import StatusBadge from "../components/StatusBadge";
import Modal from "../components/ui/Modal";
import { CardSkeleton, TableSkeleton } from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import { attendanceApi, settingsApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getAuditTrail, subscribeAuditRealtime } from "../security/auditTrail";
import { isSupabaseConfigured, testSupabaseConnection } from "../services/supabaseClient";
import { formatDateShortIndo, getTodayISO, getCurrentTimeWIB } from "../utils/attendanceUtils";

export default function AdminDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [health, setHealth] = useState(null);
  const [securityLogs, setSecurityLogs] = useState([]);
  const [supabaseStatus, setSupabaseStatus] = useState({ ok: false, checked: false, error: null });
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [manualStatus, setManualStatus] = useState("Izin");
  const [manualNote, setManualNote] = useState("");
  const [savingManual, setSavingManual] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, h] = await Promise.all([
        attendanceApi.getDashboardOverview(),
        settingsApi.getHealth(),
      ]);
      setOverview(ov);
      setHealth(h);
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

  useEffect(() => {
    if (user?.role !== "Admin") return undefined;
    let active = true;
    testSupabaseConnection().then((res) => {
      if (active) setSupabaseStatus({ ...res, checked: true });
    });
    getAuditTrail().then((logs) => {
      if (active) setSecurityLogs(logs);
    });
    const unsubscribe = subscribeAuditRealtime((newEntry) => {
      setSecurityLogs((prev) => {
        if (prev.some((e) => e.id === newEntry.id)) return prev;
        return [newEntry, ...prev].slice(0, 200);
      });
      if (newEntry.decision === "DENY" || newEntry.severity === "CRITICAL") {
        showToast({
          type: "warning",
          title: `Alert Keamanan (${newEntry.severity})`,
          message: `${newEntry.action}: ${newEntry.detail}`,
        });
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user?.role, showToast]);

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

  return (
    <Layout footerNote="Dashboard Admin · Pemantauan Real-Time Face Recognition">
      <PageHeader
        title="Dashboard Presensi"
        description="Ringkasan kehadiran siswa MA Sirnamiskin hari ini, tren mingguan, dan status layanan pengenalan wajah."
        breadcrumbs={[
          { label: "SIKECE Admin", to: "/dashboard" },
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
            <Link
              to="/scan"
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark"
            >
              <ScanFace size={16} />
              Mulai Scan Wajah
            </Link>
          </div>
        }
      />

      {loading || !overview ? (
        <>
          <CardSkeleton />
          <TableSkeleton rows={5} cols={4} />
        </>
      ) : (
        <>
          <StatCards
            summary={overview.summary}
            scopeLabel={`${overview.classes.length} kelas aktif · TA ${overview.settings.academicYear}`}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.45fr_1fr]">
            {/* Kolom Kiri: Grafik Tren Mingguan & Log Terbaru */}
            <div className="space-y-6">
              {/* Grafik Batang Tren Kehadiran 5 Hari (Pure Tailwind/SVG) */}
              <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-brand-dark">
                      Tren Kehadiran 5 Hari Terakhir
                    </h2>
                    <p className="text-xs text-brand-dark/55">
                      Perbandingan siswa tepat waktu dan terlambat berdasarkan jam masuk{" "}
                      {overview.settings.jamMasuk} WIB
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-medium text-brand-dark/70">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-brand" />
                      Tepat Waktu
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-warn-text/80" />
                      Terlambat
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-5 items-end gap-3 pt-4 sm:gap-5">
                  {overview.weeklyTrend.map((day) => {
                    const total = day.total || 1;
                    const onTimePct = Math.round((day.onTime / total) * 100);
                    const latePct = Math.round((day.late / total) * 100);
                    const isToday = day.date === overview.date;
                    return (
                      <div key={day.date} className="flex flex-col items-center gap-2">
                        <span className="text-xs font-bold text-brand-dark">
                          {day.rate}%
                        </span>
                        <div className="flex h-40 w-full max-w-[54px] flex-col justify-end overflow-hidden rounded-t-xl bg-brand-surface p-1">
                          {day.late > 0 && (
                            <div
                              style={{ height: `${Math.max(latePct, 6)}%` }}
                              title={`Terlambat: ${day.late} murid`}
                              className="w-full rounded-t-md bg-warn-text/80 transition-all"
                            />
                          )}
                          {day.onTime > 0 && (
                            <div
                              style={{ height: `${Math.max(onTimePct, 8)}%` }}
                              title={`Tepat Waktu: ${day.onTime} murid`}
                              className={`w-full bg-brand transition-all ${
                                day.late > 0 ? "rounded-b-md" : "rounded-md"
                              }`}
                            />
                          )}
                        </div>
                        <div className="text-center">
                          <p
                            className={`text-xs font-semibold ${
                              isToday ? "text-brand" : "text-brand-dark/75"
                            }`}
                          >
                            {isToday ? "Hari Ini" : formatDateShortIndo(day.date).slice(0, 6)}
                          </p>
                          <p className="text-[11px] text-brand-dark/50">
                            {day.present}/{day.total}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Daftar Murid Belum Presensi Hari Ini */}
              <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                  <div>
                    <h2 className="text-base font-bold text-brand-dark">
                      Murid Belum Presensi Hari Ini
                    </h2>
                    <p className="text-xs text-brand-dark/55">
                      Gunakan aksi cepat untuk mencatat Izin, Sakit, Alpa, atau kehadiran manual.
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
                  <ul className="divide-y divide-slate-100">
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
                          {student.faceStatus !== "registered" && (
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
            </div>

            {/* Kolom Kanan: Blue Team Monitor (Admin) + Status Sistem + Presensi Masuk Terbaru */}
            <div className="space-y-6">
              {user?.role === "Admin" && (
                <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldAlert size={18} className="text-brand" />
                      <h2 className="text-base font-bold text-brand-dark">
                        Blue Team Live Monitor
                      </h2>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        supabaseStatus.ok
                          ? "bg-brand-light text-brand-dark"
                          : isSupabaseConfigured() && supabaseStatus.checked
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      <Radio
                        size={11}
                        className={supabaseStatus.ok ? "animate-pulse text-brand" : ""}
                      />
                      {supabaseStatus.ok
                        ? "Supabase Live"
                        : isSupabaseConfigured() && supabaseStatus.checked
                        ? "Supabase Error"
                        : "Mode Lokal"}
                    </span>
                  </div>

                  {isSupabaseConfigured() && supabaseStatus.checked && !supabaseStatus.ok && (
                    <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                      Koneksi Supabase gagal: {supabaseStatus.error}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl bg-amber-50 p-3">
                      <p className="font-semibold text-amber-800">Akses Ditolak (DENY)</p>
                      <p className="mt-0.5 text-lg font-extrabold text-amber-900">
                        {securityLogs.filter((l) => l.decision === "DENY").length}
                      </p>
                    </div>
                    <div className="rounded-xl bg-red-50 p-3">
                      <p className="font-semibold text-red-700">Insiden CRITICAL</p>
                      <p className="mt-0.5 text-lg font-extrabold text-red-800">
                        {securityLogs.filter((l) => l.severity === "CRITICAL").length}
                      </p>
                    </div>
                  </div>

                  {securityLogs[0] && (
                    <div className="mt-3 rounded-xl border border-slate-100 bg-brand-surface/60 p-3 text-xs">
                      <p className="font-semibold text-brand-dark">
                        Terbaru: {securityLogs[0].action}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-brand-dark/70">
                        {securityLogs[0].detail}
                      </p>
                      <p className="mt-1 text-[10px] text-brand-dark/50">
                        {securityLogs[0].timestamp} · {securityLogs[0].actorName || securityLogs[0].actor}
                      </p>
                    </div>
                  )}

                  <Link
                    to="/security"
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-dark px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand"
                  >
                    Buka Security Center
                    <ArrowRight size={14} />
                  </Link>
                </div>
              )}

              {/* Kartu Status Koneksi Sistem */}
              <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-bold text-brand-dark">Status Sistem</h2>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      health?.apiOnline
                        ? "bg-brand-light text-brand-dark"
                        : "bg-warn-bg text-warn-text"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        health?.apiOnline ? "bg-brand" : "bg-warn-text"
                      }`}
                    />
                    {health?.apiOnline ? "Terhubung FastAPI" : "Mode Simulasi Lokal"}
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between rounded-xl bg-brand-surface/70 px-3.5 py-2.5">
                    <span className="flex items-center gap-2 text-xs font-medium text-brand-dark/70">
                      <Server size={15} className="text-brand" />
                      Backend REST API
                    </span>
                    <span className="text-xs font-semibold text-brand-dark">
                      {health?.apiOnline ? `Online (${health.latencyMs}ms)` : "Fallback localStorage"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-brand-surface/70 px-3.5 py-2.5">
                    <span className="flex items-center gap-2 text-xs font-medium text-brand-dark/70">
                      <Cpu size={15} className="text-brand" />
                      Engine Face Recognition
                    </span>
                    <span className="text-xs font-semibold text-brand">
                      InsightFace · Siap
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-brand-surface/70 px-3.5 py-2.5">
                    <span className="flex items-center gap-2 text-xs font-medium text-brand-dark/70">
                      <Clock size={15} className="text-brand" />
                      Batas Jam Masuk
                    </span>
                    <span className="text-xs font-semibold text-brand-dark">
                      {overview.settings.jamMasuk} WIB (+{overview.settings.toleransiMenit} mnt)
                    </span>
                  </div>
                </div>

                {overview.unregisteredFaceCount > 0 && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-warn-bg/80 p-3.5 text-warn-text">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                    <div className="text-xs">
                      <p className="font-bold">
                        {overview.unregisteredFaceCount} murid belum melengkapi 3 pose wajah
                      </p>
                      <Link
                        to="/daftar-murid"
                        className="mt-1 inline-flex items-center gap-1 font-semibold underline"
                      >
                        Lengkapi dataset wajah <ArrowRight size={12} />
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Aktivitas Presensi Hari Ini */}
              <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <h2 className="text-base font-bold text-brand-dark">
                    Presensi Masuk Terbaru
                  </h2>
                  <Link
                    to="/history-presensi"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                  >
                    Lihat semua <ArrowRight size={13} />
                  </Link>
                </div>

                <ul className="max-h-[340px] divide-y divide-slate-100 overflow-y-auto">
                  {overview.todayRecords.slice(0, 8).map((rec) => (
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
              </div>
            </div>
          </div>
        </>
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
