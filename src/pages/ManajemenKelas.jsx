import { useCallback, useEffect, useState } from "react";
import { BookOpen, Plus, Pencil, Trash2, Users, ScanFace } from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import Modal from "../components/ui/Modal";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import EmptyState from "../components/ui/EmptyState";
import { TableSkeleton } from "../components/ui/Skeleton";
import { classesApi, studentsApi } from "../services/api";
import { useToast } from "../context/ToastContext";

const EMPTY_FORM = {
  name: "",
  grade: "X",
  homeroomTeacher: "",
  academicYear: "2026/2027",
  semester: "Ganjil",
};

export default function ManajemenKelas() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cls, stu] = await Promise.all([classesApi.getAll(), studentsApi.getAll()]);
      setClasses(cls);
      setStudents(stu);
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal memuat data kelas",
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (cls) => {
    setEditing(cls);
    setForm({
      name: cls.name,
      grade: cls.grade,
      homeroomTeacher: cls.homeroomTeacher,
      academicYear: cls.academicYear,
      semester: cls.semester,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showToast({
        type: "warning",
        title: "Nama kelas wajib diisi",
        message: "Contoh nama kelas: X-A, XI-IPA, atau XII-IPS.",
      });
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await classesApi.update(editing.id, form);
        showToast({
          type: "success",
          title: "Kelas Diperbarui",
          message: `Data kelas ${form.name} berhasil disimpan.`,
        });
      } else {
        await classesApi.create(form);
        showToast({
          type: "success",
          title: "Kelas Ditambahkan",
          message: `Rombongan belajar ${form.name} kini tersedia di seluruh filter sistem.`,
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal menyimpan kelas",
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await classesApi.remove(deleteTarget.id);
      showToast({
        type: "success",
        title: "Kelas Dihapus",
        message: `Kelas ${deleteTarget.name} berhasil dihapus.`,
      });
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast({
        type: "error",
        title: "Tidak dapat menghapus kelas",
        message: err.message,
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Layout footerNote="Manajemen Kelas · Sumber Data Filter Rombongan Belajar">
      <PageHeader
        title="Data Kelas"
        description="Kelola rombongan belajar, wali kelas, dan tahun ajaran aktif yang terhubung otomatis ke seluruh halaman presensi."
        breadcrumbs={[
          { label: "SIKECE Admin", to: "/dashboard" },
          { label: "Data Master" },
          { label: "Data Kelas" },
        ]}
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark"
          >
            <Plus size={16} />
            Tambah Kelas
          </button>
        }
      />

      {loading ? (
        <TableSkeleton rows={4} cols={5} />
      ) : classes.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Belum ada data kelas"
          description="Tambahkan rombongan belajar terlebih dahulu sebelum mendaftarkan murid."
          actionLabel="Tambah Kelas Pertama"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {classes.map((cls) => {
            const members = students.filter((s) => s.className === cls.name);
            const registeredCount = members.filter(
              (s) => s.faceStatus === "registered"
            ).length;
            const facePct =
              members.length === 0
                ? 0
                : Math.round((registeredCount / members.length) * 100);

            return (
              <div
                key={cls.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-light font-extrabold text-brand-dark">
                        {cls.grade}
                      </span>
                      <div>
                        <h2 className="text-lg font-extrabold text-brand-dark">
                          Kelas {cls.name}
                        </h2>
                        <p className="text-xs text-brand-dark/55">
                          TA {cls.academicYear} · Semester {cls.semester}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Ubah kelas ${cls.name}`}
                        onClick={() => openEdit(cls)}
                        className="rounded-lg p-1.5 text-brand-dark/55 hover:bg-brand-surface hover:text-brand-dark"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus kelas ${cls.name}`}
                        onClick={() => setDeleteTarget(cls)}
                        className="rounded-lg p-1.5 text-brand-dark/55 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl bg-brand-surface/70 p-3 text-xs">
                    <p className="text-brand-dark/55">Wali Kelas</p>
                    <p className="mt-0.5 font-semibold text-brand-dark">
                      {cls.homeroomTeacher || "Belum ditetapkan"}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5 text-xs">
                  <div className="flex items-center justify-between text-brand-dark/70">
                    <span className="inline-flex items-center gap-1.5">
                      <Users size={14} className="text-brand" />
                      Jumlah Murid
                    </span>
                    <span className="font-bold text-brand-dark">
                      {members.length} murid
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-brand-dark/70">
                    <span className="inline-flex items-center gap-1.5">
                      <ScanFace size={14} className="text-brand" />
                      Dataset Wajah Lengkap
                    </span>
                    <span className="font-bold text-brand-dark">
                      {registeredCount}/{members.length} ({facePct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-brand-surface">
                    <div
                      style={{ width: `${facePct}%` }}
                      className="h-full rounded-full bg-brand transition-all"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah/Edit Kelas */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Kelas ${editing.name}` : "Tambah Rombongan Belajar"}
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
              form="class-form"
              disabled={saving}
              className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan Kelas"}
            </button>
          </>
        }
      >
        <form id="class-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cls-name"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Nama Kelas *
              </label>
              <input
                id="cls-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Contoh: X-A, XI-IPA, XII-IPS"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              />
            </div>

            <div>
              <label
                htmlFor="cls-grade"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Tingkat
              </label>
              <select
                id="cls-grade"
                value={form.grade}
                onChange={(e) => setForm({ ...form, grade: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              >
                <option value="X">Tingkat X</option>
                <option value="XI">Tingkat XI</option>
                <option value="XII">Tingkat XII</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="cls-teacher"
              className="mb-1.5 block text-xs font-semibold text-brand-dark"
            >
              Wali Kelas
            </label>
            <input
              id="cls-teacher"
              type="text"
              value={form.homeroomTeacher}
              onChange={(e) =>
                setForm({ ...form, homeroomTeacher: e.target.value })
              }
              placeholder="Nama lengkap wali kelas"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cls-year"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Tahun Ajaran
              </label>
              <input
                id="cls-year"
                type="text"
                value={form.academicYear}
                onChange={(e) =>
                  setForm({ ...form, academicYear: e.target.value })
                }
                placeholder="2026/2027"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              />
            </div>
            <div>
              <label
                htmlFor="cls-sem"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Semester
              </label>
              <select
                id="cls-sem"
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Hapus Rombongan Belajar?"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus kelas ${deleteTarget.name}? Kelas hanya dapat dihapus jika tidak lagi memiliki murid.`
            : ""
        }
        confirmLabel="Ya, Hapus Kelas"
      />
    </Layout>
  );
}
