import { useState } from "react";
import { UserCircle, Lock, Save, ShieldCheck } from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import Avatar from "../components/Avatar";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { authApi } from "../services/api";

export default function ProfilAdmin() {
  const { user, updateUserState } = useAuth();
  const { showToast } = useToast();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    nip: user?.nip || "",
    position: user?.position || "",
    email: user?.email || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passForm, setPassForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPass, setSavingPass] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim()) {
      showToast({
        type: "warning",
        title: "Nama wajib diisi",
        message: "Nama lengkap akun tidak boleh kosong.",
      });
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await authApi.updateProfile(profileForm);
      updateUserState(updated);
      showToast({
        type: "success",
        title: "Profil Diperbarui",
        message: "Informasi profil akun Anda berhasil disimpan.",
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal memperbarui profil",
        message: err.message,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passForm.newPassword.length < 6) {
      showToast({
        type: "warning",
        title: "Kata sandi terlalu pendek",
        message: "Kata sandi baru minimal 6 karakter.",
      });
      return;
    }
    if (passForm.newPassword !== passForm.confirmPassword) {
      showToast({
        type: "warning",
        title: "Konfirmasi tidak cocok",
        message: "Pastikan konfirmasi kata sandi baru sama persis.",
      });
      return;
    }
    setSavingPass(true);
    try {
      await authApi.changePassword({
        currentPassword: passForm.currentPassword,
        newPassword: passForm.newPassword,
      });
      setPassForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      showToast({
        type: "success",
        title: "Kata Sandi Diubah",
        message: "Kata sandi akun berhasil diperbarui.",
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal mengubah kata sandi",
        message: err.message,
      });
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <Layout footerNote="Profil Akun Admin · Keamanan & Informasi Personal">
      <PageHeader
        title="Profil Saya"
        description="Perbarui informasi identitas akun dan ubah kata sandi Anda secara berkala."
        breadcrumbs={[
          { label: "SIKECE Admin", to: "/dashboard" },
          { label: "Profil Saya" },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Form Informasi Profil */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="mb-5 flex items-center gap-3.5 border-b border-slate-100 pb-4">
            <Avatar name={profileForm.name || user?.name} size="lg" tone="dark" />
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-brand-dark">
                <UserCircle size={17} className="text-brand" />
                Informasi Akun
              </h2>
              <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-brand">
                <ShieldCheck size={13} />
                {user?.role} · @{user?.username}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="prof-name"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Nama Lengkap
              </label>
              <input
                id="prof-name"
                type="text"
                value={profileForm.name}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, name: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prof-nip"
                  className="mb-1.5 block text-xs font-semibold text-brand-dark"
                >
                  NIP
                </label>
                <input
                  id="prof-nip"
                  type="text"
                  value={profileForm.nip}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, nip: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 font-mono text-sm text-brand-dark outline-none focus:border-brand"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-pos"
                  className="mb-1.5 block text-xs font-semibold text-brand-dark"
                >
                  Jabatan
                </label>
                <input
                  id="prof-pos"
                  type="text"
                  value={profileForm.position}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, position: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-brand-dark outline-none focus:border-brand"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="prof-email"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Email Sekolah
              </label>
              <input
                id="prof-email"
                type="email"
                value={profileForm.email}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, email: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              <Save size={15} />
              {savingProfile ? "Menyimpan..." : "Simpan Perubahan Profil"}
            </button>
          </div>
        </form>

        {/* Form Ubah Kata Sandi */}
        <form
          onSubmit={handleChangePassword}
          className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="mb-5 border-b border-slate-100 pb-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-brand-dark">
              <Lock size={17} className="text-brand" />
              Ubah Kata Sandi
            </h2>
            <p className="mt-0.5 text-xs text-brand-dark/55">
              Gunakan kombinasi huruf dan angka minimal 6 karakter untuk keamanan akun.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="pass-curr"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Kata Sandi Saat Ini
              </label>
              <input
                id="pass-curr"
                type="password"
                required
                value={passForm.currentPassword}
                onChange={(e) =>
                  setPassForm({ ...passForm, currentPassword: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              />
            </div>

            <div>
              <label
                htmlFor="pass-new"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Kata Sandi Baru
              </label>
              <input
                id="pass-new"
                type="password"
                required
                value={passForm.newPassword}
                onChange={(e) =>
                  setPassForm({ ...passForm, newPassword: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              />
            </div>

            <div>
              <label
                htmlFor="pass-conf"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Konfirmasi Kata Sandi Baru
              </label>
              <input
                id="pass-conf"
                type="password"
                required
                value={passForm.confirmPassword}
                onChange={(e) =>
                  setPassForm({ ...passForm, confirmPassword: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-brand-dark outline-none focus:border-brand"
              />
            </div>

            <button
              type="submit"
              disabled={savingPass}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-dark px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand disabled:opacity-50"
            >
              <Lock size={15} />
              {savingPass ? "Memperbarui..." : "Perbarui Kata Sandi"}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
