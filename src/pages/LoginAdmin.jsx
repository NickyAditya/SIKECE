import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  School,
  Eye,
  EyeOff,
  Lock,
  User,
  ArrowRight,
  ShieldCheck,
  HelpCircle,
  Phone,
  Mail,
  KeyRound,
} from "lucide-react";
import { school } from "../data/dummyData";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import Modal from "../components/ui/Modal";
import { startOAuthLogin } from "../security/oidcProvider";
import { checkLoginRateLimit } from "../security/rateLimit";

const DEMO_ACCOUNTS = [
  { label: "Admin TU", username: "admin", password: "admin123", desc: "Akses penuh" },
  { label: "Operator", username: "operator", password: "operator123", desc: "Operasional & data" },
  { label: "Guru", username: "guru", password: "guru123", desc: "Pantau & laporan" },
];

export default function LoginAdmin() {
  const { isAuthenticated, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [oidcLoading, setOidcLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [forgotOpen, setForgotOpen] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const fromPath = location.state?.from?.pathname || "/dashboard";
  const rateLimit = checkLoginRateLimit();

  const handleOidcLogin = async () => {
    setOidcLoading(true);
    setErrorMsg("");
    try {
      const authorizeUrl = await startOAuthLogin(fromPath === "/login" ? "/dashboard" : fromPath);
      navigate(authorizeUrl);
    } catch (err) {
      setErrorMsg(err.message || "Gagal memulai alur OAuth 2.0 / OIDC.");
      setOidcLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!identifier.trim() || !password) {
      setErrorMsg("Username/NIP dan kata sandi wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await login({ identifier: identifier.trim(), password });
      showToast({
        type: "success",
        title: "Berhasil Masuk",
        message: `Selamat datang kembali, ${res.user.name}.`,
      });
      navigate(fromPath === "/login" ? "/dashboard" : fromPath, { replace: true });
    } catch (err) {
      setErrorMsg(err.message || "Gagal masuk. Periksa kembali kredensial Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  const applyDemo = (acc) => {
    setIdentifier(acc.username);
    setPassword(acc.password);
    setErrorMsg("");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-surface px-4 py-10">
      <div className="w-full max-w-md">
        {/* Identitas SIKECE & MA Sirnamiskin */}
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-dark text-brand-light shadow-md">
            <School size={28} strokeWidth={2.25} />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-brand-dark">
            SIKECE Admin
          </h1>
          <p className="mt-1 text-sm font-medium text-brand-dark/70">
            {school.fullName}
          </p>
          <p className="mt-0.5 text-xs text-brand-dark/50">
            Sistem Identifikasi Kehadiran Cerdas Elektronik · Face Recognition
          </p>
        </div>

        {/* Kartu Form Login */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-brand-dark">Masuk ke Dashboard</h2>
            <p className="mt-0.5 text-xs text-brand-dark/60">
              Gunakan akun Admin TU, Operator, atau Guru yang terdaftar.
            </p>
          </div>

          {(errorMsg || rateLimit.blocked) && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {errorMsg || rateLimit.message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-identifier"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Username atau NIP
              </label>
              <div className="relative">
                <User
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-dark/40"
                />
                <input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Contoh: admin atau NIP"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-brand-dark outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-brand-dark"
                >
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  className="text-xs font-semibold text-brand hover:underline"
                >
                  Lupa kata sandi?
                </button>
              </div>
              <div className="relative">
                <Lock
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-dark/40"
                />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-11 text-sm text-brand-dark outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-brand-dark/45 transition-colors hover:bg-brand-surface hover:text-brand-dark"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || rateLimit.blocked}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  Masuk ke Sistem
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-dark/45">
              atau
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleOidcLogin}
            disabled={oidcLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-brand-dark/20 bg-brand-surface px-4 py-2.5 text-sm font-semibold text-brand-dark transition-colors hover:border-brand hover:bg-brand-light/70 disabled:opacity-60"
          >
            <KeyRound size={16} className="text-brand" />
            {oidcLoading ? "Menyiapkan PKCE..." : "Masuk dengan SSO OAuth 2.0 / OIDC (PKCE)"}
          </button>

          {/* Akun Demo Siap Klik */}
          <div className="mt-6 border-t border-slate-100 pt-4">
            <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-dark/55">
              <ShieldCheck size={14} className="text-brand" />
              Akun Demo Pengujian (Klik untuk mengisi)
            </p>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => applyDemo(acc)}
                  className="rounded-xl border border-slate-200/80 bg-brand-surface/60 px-2.5 py-2 text-left transition-colors hover:border-brand/40 hover:bg-brand-light/60"
                >
                  <p className="text-xs font-bold text-brand-dark">{acc.label}</p>
                  <p className="text-[11px] text-brand-dark/60">{acc.username}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-brand-dark/50">
          {school.address}
        </p>
      </div>

      {/* Modal Panduan Lupa Kata Sandi */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Pemulihan Kata Sandi Akun"
        description="Demi keamanan data presensi siswa, reset kata sandi dilakukan oleh Admin TU sekolah."
        size="sm"
        footer={
          <button
            type="button"
            onClick={() => setForgotOpen(false)}
            className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark"
          >
            Mengerti
          </button>
        }
      >
        <div className="space-y-3 text-sm text-brand-dark/80">
          <div className="flex items-start gap-2.5 rounded-xl bg-brand-surface p-3.5">
            <HelpCircle size={18} className="mt-0.5 shrink-0 text-brand" />
            <p className="text-xs leading-relaxed">
              Silakan hubungi Koordinator Tata Usaha <strong>{school.tuCoordinator}</strong> untuk verifikasi identitas dan pengaturan ulang kata sandi melalui menu <em>Pengaturan Sistem → Manajemen Pengguna</em>.
            </p>
          </div>
          <div className="space-y-2 rounded-xl border border-slate-200/80 p-3.5 text-xs">
            <p className="flex items-center gap-2 text-brand-dark">
              <Phone size={14} className="text-brand" />
              <span>Telepon TU: {school.phone}</span>
            </p>
            <p className="flex items-center gap-2 text-brand-dark">
              <Mail size={14} className="text-brand" />
              <span>Email: {school.email}</span>
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
