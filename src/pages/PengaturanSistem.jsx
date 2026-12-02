import { useCallback, useEffect, useState } from "react";
import {
  Clock,
  CalendarOff,
  Users,
  ScrollText,
  Save,
  Plus,
  Trash2,
  ShieldCheck,
  Search,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import Modal from "../components/ui/Modal";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import EmptyState from "../components/ui/EmptyState";
import { TableSkeleton } from "../components/ui/Skeleton";
import { settingsApi } from "../services/api";
import { useToast } from "../context/ToastContext";
import { formatDateShortIndo } from "../utils/attendanceUtils";

const TABS = [
  { id: "schedule", label: "Jam Masuk & Sesi", icon: Clock },
  { id: "holidays", label: "Kalender Libur", icon: CalendarOff },
  { id: "users", label: "Akun Operator & Guru", icon: Users },
  { id: "audit", label: "Log Aktivitas Admin", icon: ScrollText },
];

export default function PengaturanSistem() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState("schedule");
  const [loading, setLoading] = useState(true);

  // State 4 tab
  const [settings, setSettings] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [holidays, setHolidays] = useState([]);
  const [holidayForm, setHolidayForm] = useState({
    date: "",
    title: "",
    category: "Libur Akademik",
  });
  const [deleteHolidayTarget, setDeleteHolidayTarget] = useState(null);

  const [users, setUsers] = useState([]);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState({
    username: "",
    name: "",
    nip: "",
    role: "Operator TU",
    position: "",
    email: "",
    password: "",
  });

  const [auditLogs, setAuditLogs] = useState([]);
  const [auditQuery, setAuditQuery] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, hols, usrs, logs] = await Promise.all([
        settingsApi.getSettings(),
        settingsApi.getHolidays(),
        settingsApi.getUsers(),
        settingsApi.getAuditLogs(),
      ]);
      setSettings(cfg);
      setHolidays(hols);
      setUsers(usrs);
      setAuditLogs(logs);
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal memuat pengaturan",
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await settingsApi.updateSettings({
        ...settings,
        toleransiMenit: Number(settings.toleransiMenit) || 0,
      });
      setSettings(updated);
      const logs = await settingsApi.getAuditLogs();
      setAuditLogs(logs);
      showToast({
        type: "success",
        title: "Pengaturan Disimpan",
        message: `Jam masuk ${updated.jamMasuk} WIB & aturan sesi berhasil diperbarui.`,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal menyimpan pengaturan",
        message: err.message,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddHoliday = async (e) => {
    e.preventDefault();
    try {
      await settingsApi.createHoliday(holidayForm);
      setHolidayForm({ date: "", title: "", category: "Libur Akademik" });
      showToast({
        type: "success",
        title: "Hari Libur Ditambahkan",
        message: "Tanggal libur telah masuk ke kalender akademik.",
      });
      await loadAll();
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal menambahkan hari libur",
        message: err.message,
      });
    }
  };

  const handleConfirmDeleteHoliday = async () => {
    if (!deleteHolidayTarget) return;
    try {
      await settingsApi.deleteHoliday(deleteHolidayTarget.id);
      showToast({
        type: "success",
        title: "Hari Libur Dihapus",
        message: `"${deleteHolidayTarget.title}" berhasil dihapus.`,
      });
      setDeleteHolidayTarget(null);
      await loadAll();
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal menghapus",
        message: err.message,
      });
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await settingsApi.createUser(userForm);
      setUserModalOpen(false);
      setUserForm({
        username: "",
        name: "",
        nip: "",
        role: "Operator TU",
        position: "",
        email: "",
        password: "",
      });
      showToast({
        type: "success",
        title: "Akun Dibuat",
        message: "Pengguna baru kini dapat masuk ke dashboard SIKECE.",
      });
      await loadAll();
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal membuat akun",
        message: err.message,
      });
    }
  };

  const handleToggleUserActive = async (usr) => {
    try {
      await settingsApi.updateUser(usr.id, { active: !usr.active });
      showToast({
        type: "success",
        title: "Status Akun Diperbarui",
        message: `Akun ${usr.name} kini ${!usr.active ? "Aktif" : "Nonaktif"}.`,
      });
      await loadAll();
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal mengubah status akun",
        message: err.message,
      });
    }
  };

  const filteredLogs = auditLogs.filter((log) => {
    if (!auditQuery.trim()) return true;
    const q = auditQuery.toLowerCase();
    return (
      log.actor.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.detail.toLowerCase().includes(q)
    );
  });

  return (
    <Layout footerNote="Pengaturan Sistem · Jam Masuk, Kalender Libur, Akun & Audit Log">
      <PageHeader
        title="Pengaturan Sistem"
        description="Konfigurasi jadwal masuk sekolah, kalender hari libur pesantren/nasional, akun operator & guru, serta log aktivitas admin."
        breadcrumbs={[
          { label: "SIKECE Admin", to: "/dashboard" },
          { label: "Pengaturan" },
        ]}
      />

      {/* Navigasi 4 Tab */}
      <div
        role="tablist"
        aria-label="Kategori pengaturan sistem"
        className="mb-6 flex flex-wrap gap-2 rounded-xl border border-slate-200/80 bg-white p-2 shadow-sm"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                isActive
                  ? "bg-brand-light text-brand-dark"
                  : "text-brand-dark/65 hover:bg-brand-surface hover:text-brand-dark"
              }`}
            >
              <Icon size={16} className={isActive ? "text-brand" : ""} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading || !settings ? (
        <TableSkeleton rows={5} cols={4} />
      ) : (
        <>
          {/* TAB 1: Jam Masuk & Sesi Presensi */}
          {activeTab === "schedule" && (
            <form
              onSubmit={handleSaveSettings}
              className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
            >
              <h2 className="text-lg font-bold text-brand-dark">
                Aturan Jam Masuk, Sesi Pulang & Kiosk
              </h2>
              <p className="mt-0.5 text-xs text-brand-dark/55">
                Perubahan jam masuk langsung diterapkan pada perhitungan status Tepat Waktu vs Terlambat.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="set-jam-masuk"
                    className="mb-1.5 block text-xs font-semibold text-brand-dark"
                  >
                    Jam Masuk Resmi (WIB)
                  </label>
                  <input
                    id="set-jam-masuk"
                    type="time"
                    value={settings.jamMasuk}
                    onChange={(e) =>
                      setSettings({ ...settings, jamMasuk: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-brand-dark outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label
                    htmlFor="set-toleransi"
                    className="mb-1.5 block text-xs font-semibold text-brand-dark"
                  >
                    Batas Toleransi Keterlambatan (menit)
                  </label>
                  <input
                    id="set-toleransi"
                    type="number"
                    min={0}
                    max={60}
                    value={settings.toleransiMenit}
                    onChange={(e) =>
                      setSettings({ ...settings, toleransiMenit: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-brand-dark outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label
                    htmlFor="set-academic-year"
                    className="mb-1.5 block text-xs font-semibold text-brand-dark"
                  >
                    Tahun Ajaran Aktif
                  </label>
                  <input
                    id="set-academic-year"
                    type="text"
                    value={settings.academicYear}
                    onChange={(e) =>
                      setSettings({ ...settings, academicYear: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-brand-dark outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label
                    htmlFor="set-kiosk-pin"
                    className="mb-1.5 block text-xs font-semibold text-brand-dark"
                  >
                    PIN Keluar Mode Kiosk (4–6 digit)
                  </label>
                  <input
                    id="set-kiosk-pin"
                    type="text"
                    value={settings.kioskPin}
                    onChange={(e) =>
                      setSettings({ ...settings, kioskPin: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-brand-dark outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-slate-200/80 bg-brand-surface/50 p-4">
                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-brand-dark">
                      Aktifkan Sesi Pemindaian Pulang
                    </p>
                    <p className="text-xs text-brand-dark/60">
                      Jika aktif, kamera akan mencatat jam pulang siswa setelah jam kepulangan sekolah.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.enableCheckout)}
                    onChange={(e) =>
                      setSettings({ ...settings, enableCheckout: e.target.checked })
                    }
                    className="h-5 w-5 accent-brand"
                  />
                </label>

                {settings.enableCheckout && (
                  <div className="mt-4 max-w-xs">
                    <label
                      htmlFor="set-jam-pulang"
                      className="mb-1.5 block text-xs font-semibold text-brand-dark"
                    >
                      Jam Mulai Sesi Pulang (WIB)
                    </label>
                    <input
                      id="set-jam-pulang"
                      type="time"
                      value={settings.jamPulang || "14:30"}
                      onChange={(e) =>
                        setSettings({ ...settings, jamPulang: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-brand-dark outline-none focus:border-brand"
                    />
                  </div>
                )}
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark disabled:opacity-50"
                >
                  <Save size={16} />
                  {savingSettings ? "Menyimpan..." : "Simpan Pengaturan"}
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: Kalender Libur Akademik */}
          {activeTab === "holidays" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.4fr]">
              <form
                onSubmit={handleAddHoliday}
                className="h-fit rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
              >
                <h2 className="text-base font-bold text-brand-dark">
                  Tambah Hari Libur
                </h2>
                <p className="mt-0.5 text-xs text-brand-dark/55">
                  Hari yang ditandai tidak akan menghasilkan status Alpa otomatis.
                </p>

                <div className="mt-4 space-y-3.5">
                  <div>
                    <label
                      htmlFor="hol-date"
                      className="mb-1 block text-xs font-semibold text-brand-dark"
                    >
                      Tanggal *
                    </label>
                    <input
                      id="hol-date"
                      type="date"
                      required
                      value={holidayForm.date}
                      onChange={(e) =>
                        setHolidayForm({ ...holidayForm, date: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="hol-title"
                      className="mb-1 block text-xs font-semibold text-brand-dark"
                    >
                      Keterangan Libur *
                    </label>
                    <input
                      id="hol-title"
                      type="text"
                      required
                      value={holidayForm.title}
                      onChange={(e) =>
                        setHolidayForm({ ...holidayForm, title: e.target.value })
                      }
                      placeholder="Contoh: Libur Awal Ramadhan"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="hol-cat"
                      className="mb-1 block text-xs font-semibold text-brand-dark"
                    >
                      Kategori
                    </label>
                    <select
                      id="hol-cat"
                      value={holidayForm.category}
                      onChange={(e) =>
                        setHolidayForm({ ...holidayForm, category: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand"
                    >
                      <option value="Libur Nasional">Libur Nasional</option>
                      <option value="Agenda Pesantren">Agenda Pesantren</option>
                      <option value="Libur Akademik">Libur Akademik</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark"
                  >
                    <Plus size={16} />
                    Tambahkan ke Kalender
                  </button>
                </div>
              </form>

              <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <h2 className="mb-4 text-base font-bold text-brand-dark">
                  Daftar Hari Libur Terdaftar ({holidays.length})
                </h2>

                {holidays.length === 0 ? (
                  <EmptyState
                    icon={CalendarOff}
                    title="Belum ada hari libur"
                    description="Tambahkan tanggal libur nasional atau agenda pesantren melalui form di samping."
                  />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {holidays.map((hol) => (
                      <li
                        key={hol.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div>
                          <p className="text-sm font-bold text-brand-dark">
                            {hol.title}
                          </p>
                          <p className="mt-0.5 text-xs text-brand-dark/55">
                            {formatDateShortIndo(hol.date)} ·{" "}
                            <span className="rounded bg-brand-surface px-1.5 py-0.5 font-semibold text-brand-dark">
                              {hol.category}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Hapus libur ${hol.title}`}
                          onClick={() => setDeleteHolidayTarget(hol)}
                          className="rounded-lg p-2 text-brand-dark/45 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 size={15} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Manajemen Akun Operator & Guru */}
          {activeTab === "users" && (
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-brand-dark">
                    Akun Operator TU & Dewan Guru
                  </h2>
                  <p className="text-xs text-brand-dark/55">
                    Kelola hak akses pengguna yang dapat masuk ke dashboard SIKECE.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUserModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark"
                >
                  <Plus size={16} />
                  Tambah Akun
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-brand-dark/55">
                      <th className="py-3 pr-3 font-semibold">Nama / Username</th>
                      <th className="py-3 pr-3 font-semibold">NIP</th>
                      <th className="py-3 pr-3 font-semibold">Peran</th>
                      <th className="py-3 pr-3 font-semibold">Status</th>
                      <th className="py-3 text-right font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-brand-dark">{u.name}</p>
                          <p className="text-xs text-brand-dark/50">
                            @{u.username} · {u.position}
                          </p>
                        </td>
                        <td className="py-3 pr-3 font-mono text-xs text-brand-dark/70">
                          {u.nip || "—"}
                        </td>
                        <td className="py-3 pr-3">
                          <span className="inline-flex items-center gap-1 rounded-full bg-brand-surface px-2.5 py-0.5 text-xs font-semibold text-brand-dark">
                            <ShieldCheck size={12} className="text-brand" />
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              u.active
                                ? "bg-brand-light text-brand-dark"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {u.active ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleUserActive(u)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-brand-dark hover:bg-brand-surface"
                          >
                            {u.active ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: Log Aktivitas Admin */}
          {activeTab === "audit" && (
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-brand-dark">
                    Log Aktivitas Admin ({filteredLogs.length})
                  </h2>
                  <p className="text-xs text-brand-dark/55">
                    Jejak audit perubahan presensi manual, penghapusan data murid, registrasi wajah, dan pengaturan sistem.
                  </p>
                </div>

                <div className="flex w-full items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 focus-within:border-brand sm:w-72">
                  <Search size={15} className="text-brand-dark/40" />
                  <input
                    type="text"
                    value={auditQuery}
                    onChange={(e) => setAuditQuery(e.target.value)}
                    placeholder="Cari aktor atau aktivitas..."
                    aria-label="Cari log aktivitas"
                    className="w-full bg-transparent text-xs text-brand-dark outline-none"
                  />
                </div>
              </div>

              {filteredLogs.length === 0 ? (
                <EmptyState
                  icon={ScrollText}
                  title="Belum ada log yang cocok"
                  description="Coba ubah kata kunci pencarian log aktivitas."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-brand-dark/55">
                        <th className="py-2.5 pr-3 font-semibold">Waktu</th>
                        <th className="py-2.5 pr-3 font-semibold">Pengguna</th>
                        <th className="py-2.5 pr-3 font-semibold">Aktivitas</th>
                        <th className="py-2.5 font-semibold">Detail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="whitespace-nowrap py-3 pr-3 font-mono text-xs text-brand-dark/65">
                            {log.timestamp}
                          </td>
                          <td className="py-3 pr-3">
                            <p className="text-xs font-bold text-brand-dark">
                              {log.actor}
                            </p>
                            <p className="text-[11px] text-brand-dark/50">
                              {log.role}
                            </p>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="rounded-md bg-brand-surface px-2 py-0.5 text-xs font-semibold text-brand-dark">
                              {log.action}
                            </span>
                          </td>
                          <td className="py-3 text-xs text-brand-dark/75">
                            {log.detail}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Modal Tambah Akun Pengguna */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Tambah Akun Operator / Guru"
        footer={
          <>
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-surface"
            >
              Batal
            </button>
            <button
              type="submit"
              form="add-user-form"
              className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Buat Akun
            </button>
          </>
        }
      >
        <form id="add-user-form" onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-dark">
                Username *
              </label>
              <input
                type="text"
                required
                value={userForm.username}
                onChange={(e) =>
                  setUserForm({ ...userForm, username: e.target.value })
                }
                placeholder="contoh: walikelas_xa"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-dark">
                Peran
              </label>
              <select
                value={userForm.role}
                onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand"
              >
                <option value="Admin">Admin</option>
                <option value="Operator TU">Operator TU</option>
                <option value="Guru">Guru</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-dark">
              Nama Lengkap *
            </label>
            <input
              type="text"
              required
              value={userForm.name}
              onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-dark">
                NIP
              </label>
              <input
                type="text"
                value={userForm.nip}
                onChange={(e) => setUserForm({ ...userForm, nip: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-dark">
                Kata Sandi Awal *
              </label>
              <input
                type="password"
                required
                value={userForm.password}
                onChange={(e) =>
                  setUserForm({ ...userForm, password: e.target.value })
                }
                placeholder="Minimal 6 karakter"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-dark">
              Jabatan / Keterangan
            </label>
            <input
              type="text"
              value={userForm.position}
              onChange={(e) =>
                setUserForm({ ...userForm, position: e.target.value })
              }
              placeholder="Contoh: Wali Kelas X-B"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteHolidayTarget)}
        onClose={() => setDeleteHolidayTarget(null)}
        onConfirm={handleConfirmDeleteHoliday}
        title="Hapus Hari Libur?"
        message={
          deleteHolidayTarget
            ? `Hapus "${deleteHolidayTarget.title}" (${formatDateShortIndo(
                deleteHolidayTarget.date
              )}) dari kalender libur akademik?`
            : ""
        }
        confirmLabel="Ya, Hapus"
      />
    </Layout>
  );
}
