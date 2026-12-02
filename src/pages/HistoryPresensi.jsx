import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Download,
  ScanFace,
  ClipboardEdit,
  Info,
  ChevronLeft,
  ChevronRight,
  Plus,
  History,
  RotateCcw,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import StatCards from "../components/StatCards";
import Avatar from "../components/Avatar";
import StatusBadge from "../components/StatusBadge";
import Modal from "../components/ui/Modal";
import EmptyState from "../components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "../components/ui/Skeleton";
import { attendanceApi, classesApi, studentsApi } from "../services/api";
import { useToast } from "../context/ToastContext";
import {
  formatDateShortIndo,
  getCurrentTimeWIB,
  getTodayISO,
} from "../utils/attendanceUtils";
import { exportToCSV } from "../utils/exportUtils";

const PAGE_SIZE = 10;

export default function HistoryPresensi() {
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState([]);
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [todaySummary, setTodaySummary] = useState(null);
  const [settings, setSettings] = useState(null);

  // Filter & Pagination
  const [query, setQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [classFilter, setClassFilter] = useState("Semua Kelas");
  const [statusFilter, setStatusFilter] = useState("Semua Status");
  const [page, setPage] = useState(1);

  // Modal Koreksi / Input Manual
  const [modalOpen, setModalOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    nis: "",
    date: getTodayISO(0),
    time: getCurrentTimeWIB(),
    status: "Izin",
    note: "",
  });
  const [savingManual, setSavingManual] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [recList, clsList, stuList, todayRes] = await Promise.all([
        attendanceApi.getHistory({
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          className: classFilter,
          status: statusFilter,
          query,
        }),
        classesApi.getAll(),
        studentsApi.getAll(),
        attendanceApi.getToday({ className: classFilter }),
      ]);
      setRecords(recList);
      setClasses(clsList);
      setStudents(stuList);
      setTodaySummary(todayRes.summary);
      setSettings(todayRes.settings);
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal memuat riwayat presensi",
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, classFilter, statusFilter, query, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setPage(1);
  }, [query, startDate, endDate, classFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const paginatedRecords = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return records.slice(start, start + PAGE_SIZE);
  }, [records, page]);

  const openNewManual = () => {
    setManualForm({
      nis: students[0]?.nis || "",
      date: getTodayISO(0),
      time: getCurrentTimeWIB(),
      status: "Izin",
      note: "",
    });
    setModalOpen(true);
  };

  const openEditRecord = (rec) => {
    setManualForm({
      nis: rec.nis,
      date: rec.date,
      time: rec.time || getCurrentTimeWIB(),
      status: rec.status,
      note: rec.note || "",
    });
    setModalOpen(true);
  };

  const handleSaveManual = async (e) => {
    e.preventDefault();
    if (!manualForm.nis) {
      showToast({
        type: "warning",
        title: "Pilih murid terlebih dahulu",
        message: "Murid wajib dipilih untuk koreksi presensi manual.",
      });
      return;
    }
    setSavingManual(true);
    try {
      await attendanceApi.recordManual(manualForm);
      showToast({
        type: "success",
        title: "Koreksi Presensi Tersimpan",
        message: `Status diperbarui menjadi ${manualForm.status} (Input Manual Admin).`,
      });
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal menyimpan koreksi",
        message: err.message,
      });
    } finally {
      setSavingManual(false);
    }
  };

  const handleResetFilters = () => {
    setQuery("");
    setStartDate("");
    setEndDate("");
    setClassFilter("Semua Kelas");
    setStatusFilter("Semua Status");
  };

  const handleExportCSV = () => {
    const headers = [
      "No",
      "Tanggal",
      "Jam Presensi",
      "NIS",
      "Nama Murid",
      "Kelas",
      "Metode",
      "Status",
      "Keterangan",
    ];
    const rows = records.map((r, idx) => [
      idx + 1,
      r.date,
      `${r.time} WIB`,
      r.nis,
      r.name,
      r.className,
      r.method,
      r.status,
      r.note || "-",
    ]);
    exportToCSV(`riwayat-presensi-sikece-${getTodayISO(0)}.csv`, headers, rows);
    showToast({
      type: "success",
      title: "Riwayat Diekspor",
      message: `${rows.length} catatan presensi berhasil diunduh (.csv).`,
    });
  };

  return (
    <Layout footerNote="Riwayat Presensi Harian · Face Recognition & Koreksi Manual Admin">
      <PageHeader
        title="Riwayat Presensi Harian"
        description="Telusuri log kehadiran hasil pemindaian wajah, filter berdasarkan tanggal/kelas/status, dan lakukan koreksi manual bila diperlukan."
        breadcrumbs={[
          { label: "SIKECE Admin", to: "/dashboard" },
          { label: "Presensi" },
          { label: "Riwayat Harian" },
        ]}
        actions={
          <button
            type="button"
            onClick={openNewManual}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark"
          >
            <Plus size={16} />
            Input Manual (Izin/Sakit/Alpa)
          </button>
        }
      />

      {loading && !todaySummary ? (
        <>
          <CardSkeleton />
          <TableSkeleton rows={6} cols={7} />
        </>
      ) : (
        <>
          <StatCards
            summary={todaySummary}
            scopeLabel={
              classFilter === "Semua Kelas"
                ? "Ringkasan hari ini (semua kelas)"
                : `Ringkasan hari ini (Kelas ${classFilter})`
            }
          />

          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-brand-dark">
                  Log Transaksi Presensi
                </h2>
                <p className="text-xs text-brand-dark/55">
                  Menampilkan {records.length} catatan presensi · Terbaru lebih dahulu
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-brand-dark hover:bg-brand-surface"
                >
                  <RotateCcw size={14} />
                  Reset Filter
                </button>
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-surface"
                >
                  <Download size={15} />
                  Ekspor (.csv)
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 focus-within:border-brand lg:col-span-2">
                <Search size={16} className="text-brand-dark/40" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama, NIS, atau catatan..."
                  aria-label="Cari riwayat presensi"
                  className="w-full bg-transparent text-sm text-brand-dark outline-none placeholder:text-brand-dark/40"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  aria-label="Tanggal mulai"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-brand-dark outline-none focus:border-brand"
                />
                <span className="text-xs text-brand-dark/40">–</span>
                <input
                  type="date"
                  aria-label="Tanggal akhir"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-brand-dark outline-none focus:border-brand"
                />
              </div>

              <select
                aria-label="Filter kelas"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-brand-dark outline-none focus:border-brand"
              >
                <option value="Semua Kelas">Semua Kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.name}>
                    Kelas {c.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter status kehadiran"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-brand-dark outline-none focus:border-brand"
              >
                <option value="Semua Status">Semua Status</option>
                <option value="Tepat Waktu">Tepat Waktu</option>
                <option value="Terlambat">Terlambat</option>
                <option value="Izin">Izin</option>
                <option value="Sakit">Sakit</option>
                <option value="Alpa">Alpa</option>
              </select>
            </div>

            {/* Tabel Riwayat */}
            {paginatedRecords.length === 0 ? (
              <EmptyState
                icon={History}
                title="Tidak ada catatan presensi"
                description="Belum ada log presensi yang sesuai dengan rentang tanggal atau filter saat ini."
                actionLabel="Reset Filter"
                onAction={handleResetFilters}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-brand-dark/60">
                      <th className="py-3 pr-3 font-semibold">No.</th>
                      <th className="py-3 pr-3 font-semibold">Murid / NIS</th>
                      <th className="py-3 pr-3 font-semibold">Tanggal</th>
                      <th className="py-3 pr-3 font-semibold">Jam</th>
                      <th className="py-3 pr-3 font-semibold">Kelas</th>
                      <th className="py-3 pr-3 font-semibold">Metode</th>
                      <th className="py-3 pr-3 font-semibold">Status</th>
                      <th className="py-3 text-right font-semibold">Koreksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedRecords.map((rec, idx) => {
                      const rowNum = (page - 1) * PAGE_SIZE + idx + 1;
                      const isFace = rec.method === "Face Recognition";
                      return (
                        <tr
                          key={rec.id || `${rec.nis}-${rec.date}-${rec.time}`}
                          className="hover:bg-brand-surface/40"
                        >
                          <td className="py-3 pr-3 text-brand-dark/55">
                            {String(rowNum).padStart(2, "0")}
                          </td>
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-3">
                              <Avatar name={rec.name} size="sm" />
                              <div>
                                <p className="font-semibold text-brand-dark">
                                  {rec.name}
                                </p>
                                <p className="text-xs text-brand-dark/50">
                                  {rec.nis}
                                  {rec.note ? ` · ${rec.note}` : ""}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-3 text-brand-dark/75">
                            {formatDateShortIndo(rec.date)}
                          </td>
                          <td className="py-3 pr-3 font-mono text-xs text-brand-dark/75">
                            {rec.time} WIB
                          </td>
                          <td className="py-3 pr-3">
                            <span className="rounded-md bg-brand-surface px-2.5 py-1 text-xs font-semibold text-brand-dark">
                              {rec.className}
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-xs text-brand-dark/75">
                            <span className="inline-flex items-center gap-1.5">
                              {isFace ? (
                                <ScanFace size={14} className="text-brand" />
                              ) : (
                                <ClipboardEdit size={14} className="text-warn-text" />
                              )}
                              {rec.method}
                            </span>
                          </td>
                          <td className="py-3 pr-3">
                            <StatusBadge status={rec.status} />
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              aria-label={`Koreksi presensi ${rec.name}`}
                              onClick={() => openEditRecord(rec)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-brand-dark transition-colors hover:bg-brand-surface"
                            >
                              <ClipboardEdit size={13} className="text-brand" />
                              Koreksi
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Fungsional */}
            {records.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <p className="text-xs text-brand-dark/55">
                  Menampilkan {(page - 1) * PAGE_SIZE + 1}–
                  {Math.min(page * PAGE_SIZE, records.length)} dari {records.length}{" "}
                  catatan presensi
                </p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Halaman sebelumnya"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-brand-dark hover:bg-brand-surface disabled:opacity-40"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  {Array.from({ length: totalPages }).map((_, i) => {
                    const pNum = i + 1;
                    return (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => setPage(pNum)}
                        className={`flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-bold transition-colors ${
                          page === pNum
                            ? "bg-brand-light text-brand-dark"
                            : "border border-slate-200 text-brand-dark/70 hover:bg-brand-surface"
                        }`}
                      >
                        {pNum}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    aria-label="Halaman berikutnya"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-brand-dark hover:bg-brand-surface disabled:opacity-40"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>

          <p className="mt-4 flex items-center gap-2 text-xs text-brand-dark/55">
            <Info size={14} className="shrink-0 text-brand" />
            Jam masuk aktif {settings?.jamMasuk || "07:00"} WIB (toleransi{" "}
            {settings?.toleransiMenit ?? 5} menit). Catatan dihasilkan dari pemindaian wajah otomatis (Face Recognition) atau koreksi manual oleh Admin.
          </p>
        </>
      )}

      {/* Modal Koreksi / Input Presensi Manual */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Koreksi / Input Presensi Manual"
        description='Catatan yang disimpan melalui form ini akan otomatis dilabeli metode "Input Manual (Admin)" dan dicatat pada Log Aktivitas.'
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-surface"
            >
              Batal
            </button>
            <button
              type="submit"
              form="manual-correction-form"
              disabled={savingManual}
              className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {savingManual ? "Menyimpan..." : "Simpan Koreksi"}
            </button>
          </>
        }
      >
        <form id="manual-correction-form" onSubmit={handleSaveManual} className="space-y-4">
          <div>
            <label
              htmlFor="corr-student"
              className="mb-1.5 block text-xs font-semibold text-brand-dark"
            >
              Murid *
            </label>
            <select
              id="corr-student"
              value={manualForm.nis}
              onChange={(e) =>
                setManualForm({ ...manualForm, nis: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
            >
              {students.map((s) => (
                <option key={s.nis} value={s.nis}>
                  {s.name} ({s.nis} · {s.className})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="corr-date"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Tanggal
              </label>
              <input
                id="corr-date"
                type="date"
                value={manualForm.date}
                onChange={(e) =>
                  setManualForm({ ...manualForm, date: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              />
            </div>

            <div>
              <label
                htmlFor="corr-status"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Status Kehadiran *
              </label>
              <select
                id="corr-status"
                value={manualForm.status}
                onChange={(e) =>
                  setManualForm({ ...manualForm, status: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              >
                <option value="Tepat Waktu">Tepat Waktu</option>
                <option value="Terlambat">Terlambat</option>
                <option value="Izin">Izin</option>
                <option value="Sakit">Sakit</option>
                <option value="Alpa">Alpa</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="corr-note"
              className="mb-1.5 block text-xs font-semibold text-brand-dark"
            >
              Catatan / Alasan Koreksi
            </label>
            <textarea
              id="corr-note"
              rows={3}
              value={manualForm.note}
              onChange={(e) =>
                setManualForm({ ...manualForm, note: e.target.value })
              }
              placeholder="Contoh: Surat keterangan sakit dari orang tua / izin kegiatan lomba"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
            />
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
