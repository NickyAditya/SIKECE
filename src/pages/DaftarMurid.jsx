import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  Download,
  Upload,
  UserPlus,
  ArrowUpDown,
  ExternalLink,
  Trash2,
  Users,
  ScanFace,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import StatCards from "../components/StatCards";
import Avatar from "../components/Avatar";
import StatusBadge from "../components/StatusBadge";
import Modal from "../components/ui/Modal";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import EmptyState from "../components/ui/EmptyState";
import { CardSkeleton, TableSkeleton } from "../components/ui/Skeleton";
import { attendanceApi, classesApi, studentsApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { exportToCSV } from "../utils/exportUtils";
import { getTodayISO } from "../utils/attendanceUtils";

export default function DaftarMurid() {
  const { user, can } = useAuth();
  const { showToast } = useToast();

  const canImport = can("students:import").allowed;
  const canWrite = can("students:write").allowed;
  const canDelete = can("students:delete").allowed;

  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [todayRecords, setTodayRecords] = useState([]);
  const [summary, setSummary] = useState(null);

  // Pencarian debounced 300ms + filter + sorting
  const [rawQuery, setRawQuery] = useState("");
  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState("Semua Kelas");
  const [faceFilter, setFaceFilter] = useState("Semua Dataset");
  const [sortBy, setSortBy] = useState({ field: "name", dir: "asc" });

  // Modal Tambah Murid
  const [addOpen, setAddOpen] = useState(false);
  const [formState, setFormState] = useState({
    nis: "",
    name: "",
    gender: "L",
    className: "",
    parentPhone: "",
  });
  const [savingAdd, setSavingAdd] = useState(false);

  // Confirm Hapus Murid
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(rawQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [rawQuery]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stuList, clsList, todayRes] = await Promise.all([
        studentsApi.getAll(),
        classesApi.getAll(),
        attendanceApi.getToday({ className: classFilter }),
      ]);
      setStudents(stuList);
      setClasses(clsList);
      setTodayRecords(todayRes.records);
      setSummary(todayRes.summary);
      if (clsList.length > 0) {
        setFormState((prev) =>
          prev.className ? prev : { ...prev, className: clsList[0].name }
        );
      }
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal memuat daftar murid",
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [classFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const todayMap = useMemo(() => {
    const map = new Map();
    todayRecords.forEach((r) => map.set(r.nis, r));
    return map;
  }, [todayRecords]);

  const filteredAndSorted = useMemo(() => {
    const q = query.toLowerCase();
    const list = students.filter((s) => {
      const matchesQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q);
      const matchesClass =
        classFilter === "Semua Kelas" || s.className === classFilter;
      const matchesFace =
        faceFilter === "Semua Dataset" || s.faceStatus === faceFilter;
      return matchesQuery && matchesClass && matchesFace;
    });

    const dir = sortBy.dir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      const valA = String(a[sortBy.field] || "").toLowerCase();
      const valB = String(b[sortBy.field] || "").toLowerCase();
      return valA.localeCompare(valB) * dir;
    });
    return list;
  }, [students, query, classFilter, faceFilter, sortBy]);

  const toggleSort = (field) => {
    setSortBy((prev) =>
      prev.field === field
        ? { field, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { field, dir: "asc" }
    );
  };

  const handleResetFilters = () => {
    setRawQuery("");
    setQuery("");
    setClassFilter("Semua Kelas");
    setFaceFilter("Semua Dataset");
  };

  const handleExportCSV = () => {
    const headers = [
      "No",
      "NIS",
      "Nama Lengkap",
      "Jenis Kelamin",
      "Kelas",
      "Status Dataset Wajah",
      "Status Presensi Hari Ini",
      "Jam Presensi",
    ];
    const rows = filteredAndSorted.map((s, idx) => {
      const rec = todayMap.get(s.nis);
      const faceLabel =
        s.faceStatus === "registered"
          ? "Wajah Terdaftar"
          : s.faceStatus === "incomplete"
          ? "Perlu Foto Ulang"
          : "Belum Registrasi Wajah";
      return [
        idx + 1,
        s.nis,
        s.name,
        s.gender === "L" ? "Laki-laki" : "Perempuan",
        s.className,
        faceLabel,
        rec ? rec.status : "Belum Presensi",
        rec ? `${rec.time} WIB` : "-",
      ];
    });
    exportToCSV(`daftar-murid-ma-sirnamiskin-${getTodayISO(0)}.csv`, headers, rows);
    showToast({
      type: "success",
      title: "Berhasil Mengunduh CSV",
      message: `${rows.length} baris data murid berhasil diekspor.`,
    });
  };

  const handleCreateStudent = async (e) => {
    e.preventDefault();
    if (!formState.nis.trim() || !formState.name.trim()) {
      showToast({
        type: "warning",
        title: "Form belum lengkap",
        message: "NIS dan nama lengkap murid wajib diisi.",
      });
      return;
    }
    setSavingAdd(true);
    try {
      await studentsApi.create(formState);
      showToast({
        type: "success",
        title: "Murid Ditambahkan",
        message: `${formState.name} berhasil ditambahkan. Lanjutkan registrasi wajah pada halaman detail.`,
      });
      setAddOpen(false);
      setFormState({
        nis: "",
        name: "",
        gender: "L",
        className: classes[0]?.name || "X-A",
        parentPhone: "",
      });
      await loadData();
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal menambahkan murid",
        message: err.message,
      });
    } finally {
      setSavingAdd(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await studentsApi.remove(deleteTarget.nis);
      showToast({
        type: "success",
        title: "Data Murid Dihapus",
        message: `${deleteTarget.name} (${deleteTarget.nis}) telah dihapus.`,
      });
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal menghapus murid",
        message: err.message,
      });
    } finally {
      setDeleting(false);
    }
  };

  const maleCount = filteredAndSorted.filter((s) => s.gender === "L").length;
  const femaleCount = filteredAndSorted.filter((s) => s.gender === "P").length;

  return (
    <Layout footerNote="Data Master Murid · Kelola Biodata & Dataset Wajah">
      <PageHeader
        title="Daftar Murid"
        description={
          user?.role === "Guru"
            ? `Daftar murid kelas ${(user.assignedClasses || []).join(", ")}, status dataset wajah, dan kehadiran hari ini.`
            : "Kelola data induk seluruh siswa MA Sirnamiskin, status dataset biometrik wajah, dan kehadiran hari ini."
        }
        breadcrumbs={[
          { label: "SIKECE", to: "/dashboard" },
          ...(user?.role === "Admin" ? [{ label: "Data Master" }] : []),
          { label: "Daftar Murid" },
        ]}
        actions={
          (canImport || canWrite) ? (
            <div className="flex flex-wrap items-center gap-2">
              {canImport && (
                <Link
                  to="/daftar-murid/import"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-sm font-semibold text-brand-dark shadow-sm transition-colors hover:bg-brand-surface"
                >
                  <Upload size={15} />
                  Import CSV
                </Link>
              )}
              {canWrite && (
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark"
                >
                  <UserPlus size={16} />
                  Tambah Murid
                </button>
              )}
            </div>
          ) : null
        }
      />

      {loading ? (
        <>
          <CardSkeleton />
          <TableSkeleton rows={6} cols={7} />
        </>
      ) : (
        <>
          <StatCards
            summary={summary}
            scopeLabel={
              classFilter === "Semua Kelas"
                ? `Seluruh ${classes.length} kelas aktif`
                : `Kelas ${classFilter}`
            }
          />

          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-brand-dark">
                  Master Data Siswa
                </h2>
                <p className="text-xs text-brand-dark/55">
                  {canWrite
                    ? "Klik nama atau tombol detail untuk mengatur biodata dan 3 pose sampel wajah siswa."
                    : "Klik nama atau tombol detail untuk melihat profil dan riwayat kehadiran individu siswa."}
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-brand-dark transition-colors hover:bg-brand-surface"
              >
                <Download size={15} />
                Unduh Daftar (.csv)
              </button>
            </div>

            {/* Filter Bar */}
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 focus-within:border-brand">
                <Search size={16} className="text-brand-dark/40" />
                <input
                  type="text"
                  value={rawQuery}
                  onChange={(e) => setRawQuery(e.target.value)}
                  placeholder="Cari nama, NIS, atau kelas murid..."
                  aria-label="Cari murid"
                  className="w-full bg-transparent text-sm text-brand-dark outline-none placeholder:text-brand-dark/40"
                />
              </div>

              <select
                aria-label="Filter berdasarkan kelas"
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
                aria-label="Filter status dataset wajah"
                value={faceFilter}
                onChange={(e) => setFaceFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-brand-dark outline-none focus:border-brand"
              >
                <option value="Semua Dataset">Semua Dataset Wajah</option>
                <option value="registered">Wajah Terdaftar</option>
                <option value="incomplete">Perlu Foto Ulang</option>
                <option value="unregistered">Belum Registrasi Wajah</option>
              </select>
            </div>

            {/* Tabel Murid */}
            {filteredAndSorted.length === 0 ? (
              <EmptyState
                icon={Users}
                title="Murid tidak ditemukan"
                description="Tidak ada data murid yang cocok dengan kata kunci atau filter yang dipilih."
                actionLabel="Reset Filter"
                onAction={handleResetFilters}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-brand-dark/60">
                      <th className="py-3 pr-3 font-semibold">No.</th>
                      <th className="py-3 pr-3 font-semibold">
                        <button
                          type="button"
                          onClick={() => toggleSort("nis")}
                          className="inline-flex items-center gap-1 hover:text-brand-dark"
                        >
                          NIS <ArrowUpDown size={13} />
                        </button>
                      </th>
                      <th className="py-3 pr-3 font-semibold">
                        <button
                          type="button"
                          onClick={() => toggleSort("name")}
                          className="inline-flex items-center gap-1 hover:text-brand-dark"
                        >
                          Nama Murid <ArrowUpDown size={13} />
                        </button>
                      </th>
                      <th className="py-3 pr-3 font-semibold">
                        <button
                          type="button"
                          onClick={() => toggleSort("className")}
                          className="inline-flex items-center gap-1 hover:text-brand-dark"
                        >
                          Kelas <ArrowUpDown size={13} />
                        </button>
                      </th>
                      <th className="py-3 pr-3 font-semibold">
                        <button
                          type="button"
                          onClick={() => toggleSort("faceStatus")}
                          className="inline-flex items-center gap-1 hover:text-brand-dark"
                        >
                          Dataset Wajah <ArrowUpDown size={13} />
                        </button>
                      </th>
                      <th className="py-3 pr-3 font-semibold">Status Hari Ini</th>
                      <th className="py-3 text-right font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAndSorted.map((s, idx) => {
                      const rec = todayMap.get(s.nis);
                      return (
                        <tr key={s.nis} className="hover:bg-brand-surface/40">
                          <td className="py-3 pr-3 text-brand-dark/55">
                            {String(idx + 1).padStart(2, "0")}
                          </td>
                          <td className="py-3 pr-3 font-mono text-xs text-brand-dark/75">
                            {s.nis}
                          </td>
                          <td className="py-3 pr-3">
                            <Link
                              to={`/daftar-murid/${s.nis}`}
                              className="group flex items-center gap-3"
                            >
                              <Avatar name={s.name} size="sm" />
                              <div>
                                <p className="font-semibold text-brand-dark group-hover:text-brand group-hover:underline">
                                  {s.name}
                                </p>
                                <p className="text-xs text-brand-dark/50">
                                  {s.gender === "L" ? "Laki-laki" : "Perempuan"}
                                </p>
                              </div>
                            </Link>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="rounded-md bg-brand-surface px-2.5 py-1 text-xs font-semibold text-brand-dark">
                              {s.className}
                            </span>
                          </td>
                          <td className="py-3 pr-3">
                            <StatusBadge status={s.faceStatus} />
                          </td>
                          <td className="py-3 pr-3">
                            <StatusBadge
                              status={rec ? rec.status : "Belum Presensi"}
                            />
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Link
                                to={`/daftar-murid/${s.nis}`}
                                aria-label={`Lihat detail murid ${s.name}`}
                                title={canWrite ? "Detail & Registrasi Wajah" : "Lihat Detail Murid"}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-brand-dark transition-colors hover:bg-brand-light"
                              >
                                <ScanFace size={14} className="text-brand" />
                                <span className="hidden xl:inline">Detail</span>
                                <ExternalLink size={12} className="text-brand-dark/50" />
                              </Link>
                              {canDelete && (
                                <button
                                  type="button"
                                  aria-label={`Hapus data murid ${s.name}`}
                                  onClick={() => setDeleteTarget(s)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-brand-dark/45 transition-colors hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Teks Penghitung yang Sudah Diperbaiki */}
            <p className="mt-4 text-xs text-brand-dark/55">
              Menampilkan{" "}
              <strong className="text-brand-dark">
                {filteredAndSorted.length}
              </strong>{" "}
              dari{" "}
              <strong className="text-brand-dark">{students.length}</strong>{" "}
              murid · {maleCount} laki-laki · {femaleCount} perempuan
            </p>
          </div>
        </>
      )}

      {/* Modal Tambah Murid Baru (khusus Admin / students:write) */}
      {canWrite && (
        <Modal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          title="Tambah Murid Baru"
          description="Masukkan biodata siswa baru MA Sirnamiskin. Sampel wajah dapat direkam setelah data disimpan."
          footer={
            <>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-surface"
              >
                Batal
              </button>
              <button
                type="submit"
                form="add-student-form"
                disabled={savingAdd}
                className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                {savingAdd ? "Menyimpan..." : "Simpan Murid"}
              </button>
            </>
          }
        >
          <form id="add-student-form" onSubmit={handleCreateStudent} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="stu-nis"
                  className="mb-1.5 block text-xs font-semibold text-brand-dark"
                >
                  NIS *
                </label>
                <input
                  id="stu-nis"
                  type="text"
                  required
                  value={formState.nis}
                  onChange={(e) => setFormState({ ...formState, nis: e.target.value })}
                  placeholder="Contoh: 25261099"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
                />
              </div>

              <div>
                <label
                  htmlFor="stu-class"
                  className="mb-1.5 block text-xs font-semibold text-brand-dark"
                >
                  Kelas *
                </label>
                <select
                  id="stu-class"
                  value={formState.className}
                  onChange={(e) =>
                    setFormState({ ...formState, className: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="stu-name"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Nama Lengkap *
              </label>
              <input
                id="stu-name"
                type="text"
                required
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="Nama lengkap sesuai data sekolah"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="stu-gender"
                  className="mb-1.5 block text-xs font-semibold text-brand-dark"
                >
                  Jenis Kelamin
                </label>
                <select
                  id="stu-gender"
                  value={formState.gender}
                  onChange={(e) =>
                    setFormState({ ...formState, gender: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="stu-phone"
                  className="mb-1.5 block text-xs font-semibold text-brand-dark"
                >
                  No. Telepon Orang Tua
                </label>
                <input
                  id="stu-phone"
                  type="tel"
                  value={formState.parentPhone}
                  onChange={(e) =>
                    setFormState({ ...formState, parentPhone: e.target.value })
                  }
                  placeholder="0812xxxxxxxx"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
                />
              </div>
            </div>
          </form>
        </Modal>
      )}

      {/* Dialog Konfirmasi Hapus (khusus Admin / students:delete) */}
      {canDelete && (
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDeleteStudent}
          loading={deleting}
          title="Hapus Data Murid?"
          message={
            deleteTarget
              ? `Anda akan menghapus data ${deleteTarget.name} (NIS ${deleteTarget.nis}) beserta sampel dataset wajahnya. Tindakan ini akan dicatat pada Log Aktivitas Admin.`
              : ""
          }
          confirmLabel="Ya, Hapus Murid"
        />
      )}
    </Layout>
  );
}
