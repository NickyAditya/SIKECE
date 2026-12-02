import { useEffect, useMemo, useState } from "react";
import {
  ShieldAlert,
  Lock,
  KeyRound,
  FileCheck2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Download,
  RefreshCw,
  Users,
  ShieldCheck,
  Radio,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { STRIDE_ACTORS, STRIDE_THREATS } from "../security/strideData";
import {
  ACTION_LABELS,
  ROLE_PERMISSIONS,
  ROLES,
  evaluateAccess,
  resolveUserAttributes,
} from "../security/accessControl";
import {
  decodeJWTUnsafe,
  SIM_JWT_SECRET,
  verifyJWT,
  maskSensitive,
} from "../security/crypto";
import { OIDC_CONFIG, startOAuthLogin } from "../security/oidcProvider";
import {
  exportAuditTrailJSON,
  getAuditTrail,
  subscribeAuditRealtime,
  verifyAuditChain,
} from "../security/auditTrail";
import { isSupabaseConfigured, testSupabaseConnection } from "../services/supabaseClient";
import { useNavigate } from "react-router-dom";

const TABS = [
  { id: "stride", label: "Threat Model (STRIDE)", icon: ShieldAlert },
  { id: "rbac", label: "RBAC & ABAC", icon: Users },
  { id: "oidc", label: "OAuth 2.0 & OIDC", icon: KeyRound },
  { id: "crypto", label: "Encryption & Audit Trail", icon: Lock },
];

const SEVERITY_BADGE = {
  Critical: "bg-red-100 text-red-700 border-red-200",
  High: "bg-orange-100 text-orange-700 border-orange-200",
  Medium: "bg-amber-100 text-amber-800 border-amber-200",
  Low: "bg-slate-100 text-slate-700 border-slate-200",
};

export default function SecurityCenter() {
  const { user, token, idToken, authMethod } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("stride");
  const [strideFilter, setStrideFilter] = useState("Semua");

  // ABAC Simulator State
  const [simRole, setSimRole] = useState(user?.role || ROLES.GURU);
  const [simAction, setSimAction] = useState("attendance:manual");
  const [simClass, setSimClass] = useState("X-A");
  const [simHour, setSimHour] = useState(10);
  const [simNote, setSimNote] = useState("");

  // OIDC Inspector State
  const [accessVerification, setAccessVerification] = useState(null);
  const [idVerification, setIdVerification] = useState(null);

  // Audit & Crypto State
  const [auditEntries, setAuditEntries] = useState([]);
  const [chainStatus, setChainStatus] = useState(null);
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [supabaseStatus, setSupabaseStatus] = useState({ ok: false, checked: false, error: null });

  const simSubject = useMemo(() => {
    const base = {
      id: "sim-user",
      name: `Simulasi ${simRole}`,
      role: simRole,
      active: true,
    };
    return { ...base, ...resolveUserAttributes(base) };
  }, [simRole]);

  const simDecision = useMemo(
    () =>
      evaluateAccess(
        simSubject,
        simAction,
        { className: simClass },
        { hour: Number(simHour), overrideReason: simNote }
      ),
    [simSubject, simAction, simClass, simHour, simNote]
  );

  const decodedAccess = useMemo(() => decodeJWTUnsafe(token), [token]);
  const decodedId = useMemo(() => decodeJWTUnsafe(idToken), [idToken]);

  const rawEncryptedSample = useMemo(() => {
    try {
      const raw = localStorage.getItem("sikece_admin_v1_students");
      if (!raw) return null;
      const list = JSON.parse(raw);
      return Array.isArray(list) && list.length > 0 ? list[0] : null;
    } catch {
      return null;
    }
  }, [activeTab]);

  useEffect(() => {
    let active = true;
    async function checkTokens() {
      if (token) {
        const res = await verifyJWT(token, SIM_JWT_SECRET);
        if (active) setAccessVerification(res);
      }
      if (idToken) {
        const resId = await verifyJWT(idToken, SIM_JWT_SECRET);
        if (active) setIdVerification(resId);
      }
    }
    checkTokens();
    return () => {
      active = false;
    };
  }, [token, idToken]);

  const loadAuditData = async () => {
    setVerifyingChain(true);
    try {
      const [logs, verification] = await Promise.all([
        getAuditTrail(),
        verifyAuditChain(),
      ]);
      setAuditEntries(logs);
      setChainStatus(verification);
    } finally {
      setVerifyingChain(false);
    }
  };

  useEffect(() => {
    let active = true;
    testSupabaseConnection().then((res) => {
      if (active) setSupabaseStatus({ ...res, checked: true });
    });
    loadAuditData();
    const unsubscribe = subscribeAuditRealtime((newEntry) => {
      setAuditEntries((prev) => {
        if (prev.some((e) => e.id === newEntry.id)) return prev;
        return [newEntry, ...prev].slice(0, 200);
      });
      if (newEntry.decision === "DENY" || newEntry.severity === "CRITICAL") {
        showToast({
          type: "warning",
          title: `Deteksi Blue Team (${newEntry.severity})`,
          message: `${newEntry.action}: ${newEntry.detail}`,
        });
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [showToast]);

  const supabaseConfigured = isSupabaseConfigured();
  const supabaseLive = supabaseStatus.ok;
  const denyCount = useMemo(
    () => auditEntries.filter((e) => e.decision === "DENY").length,
    [auditEntries]
  );
  const criticalCount = useMemo(
    () => auditEntries.filter((e) => e.severity === "CRITICAL").length,
    [auditEntries]
  );

  const handleVerifyChain = async () => {
    setVerifyingChain(true);
    const result = await verifyAuditChain();
    setChainStatus(result);
    setVerifyingChain(false);
    showToast({
      type: result.valid ? "success" : "error",
      title: result.valid ? "Audit Chain Valid" : "Manipulasi Terdeteksi!",
      message: result.reason,
    });
  };

  const handleExportAudit = async () => {
    const json = await exportAuditTrailJSON();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sikece-audit-trail-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTriggerOidc = async () => {
    const url = await startOAuthLogin("/security");
    navigate(url);
  };

  const filteredThreats =
    strideFilter === "Semua"
      ? STRIDE_THREATS
      : STRIDE_THREATS.filter((t) => t.category === strideFilter);

  return (
    <Layout>
      <PageHeader
        title="Security Center & Pentest Lab"
        description="Implementasi 4 pilar keamanan SIKECE: Threat Modeling (STRIDE), RBAC + ABAC, OAuth 2.0 / OIDC (PKCE S256), serta AES-256-GCM Encryption & Tamper-Evident Audit Trail."
        breadcrumbs={[
          { label: "SIKECE Admin", to: "/dashboard" },
          { label: "Security Center" },
        ]}
      />

      {/* Blue Team Realtime Status Banner */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-brand-dark/60">Monitoring Realtime</span>
            <Radio
              size={15}
              className={
                supabaseLive
                  ? "animate-pulse text-brand"
                  : supabaseConfigured && supabaseStatus.checked
                  ? "text-red-600"
                  : "text-amber-600"
              }
            />
          </div>
          <p className="mt-1 text-sm font-bold text-brand-dark">
            {supabaseLive
              ? "Supabase Realtime Aktif"
              : supabaseConfigured && supabaseStatus.checked
              ? "Supabase Error"
              : "Mode Lokal Browser"}
          </p>
          <p className="mt-0.5 text-[11px] text-brand-dark/60">
            {supabaseLive
              ? "Menerima log serangan lintas perangkat secara live."
              : supabaseConfigured && supabaseStatus.checked
              ? supabaseStatus.error
              : "Isi VITE_SUPABASE_URL & KEY untuk live antar laptop."}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <span className="text-xs font-semibold text-brand-dark/60">Total Log Tercatat</span>
          <p className="mt-1 text-2xl font-extrabold text-brand-dark">{auditEntries.length}</p>
          <p className="mt-0.5 text-[11px] text-brand-dark/60">Audit trail SHA-256</p>
        </div>

        <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-4 shadow-sm">
          <span className="text-xs font-semibold text-amber-800">Akses Ditolak (DENY)</span>
          <p className="mt-1 text-2xl font-extrabold text-amber-900">{denyCount}</p>
          <p className="mt-0.5 text-[11px] text-amber-800/75">Percobaan RBAC / ABAC / Login gagal</p>
        </div>

        <div className="rounded-xl border border-red-200/80 bg-red-50/60 p-4 shadow-sm">
          <span className="text-xs font-semibold text-red-700">Insiden CRITICAL</span>
          <p className="mt-1 text-2xl font-extrabold text-red-800">{criticalCount}</p>
          <p className="mt-0.5 text-[11px] text-red-700/80">Tampering JWT, CSRF OAuth, Brute Force</p>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={[
                "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors",
                isActive
                  ? "bg-brand-dark text-white shadow-sm"
                  : "border border-slate-200/80 bg-white text-brand-dark hover:bg-brand-light/50",
              ].join(" ")}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: STRIDE THREAT MODEL */}
      {activeTab === "stride" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-brand-dark">
              Daftar Aktor & Trust Boundary (6 Aktor Terlibat)
            </h2>
            <p className="mt-1 text-xs text-brand-dark/60">
              Pemetaan seluruh aktor internal, perangkat kiosk, subjek biometrik, dan pentester eksternal (lihat dokumentasi lengkap di <code className="rounded bg-brand-surface px-1.5 py-0.5">SECURITY_STRIDE.md</code>).
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {STRIDE_ACTORS.map((actor) => (
                <div
                  key={actor.id}
                  className="rounded-xl border border-slate-200/80 bg-brand-surface/50 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-brand">{actor.id}</span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-brand-dark">
                      {actor.clearance}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-brand-dark">{actor.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-brand-dark/70">{actor.scope}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-brand-dark">
                  Matriks Ancaman STRIDE ({filteredThreats.length} Skenario)
                </h2>
                <p className="text-xs text-brand-dark/60">
                  Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, Elevation of Privilege.
                </p>
              </div>
              <select
                value={strideFilter}
                onChange={(e) => setStrideFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-brand-dark outline-none focus:border-brand"
              >
                <option value="Semua">Semua Kategori STRIDE</option>
                <option value="Spoofing">Spoofing (S)</option>
                <option value="Tampering">Tampering (T)</option>
                <option value="Repudiation">Repudiation (R)</option>
                <option value="Information Disclosure">Information Disclosure (I)</option>
                <option value="Denial of Service">Denial of Service (D)</option>
                <option value="Elevation of Privilege">Elevation of Privilege (E)</option>
              </select>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-brand-dark/60">
                    <th className="py-2.5 pr-3 font-semibold">ID</th>
                    <th className="py-2.5 pr-3 font-semibold">Kategori</th>
                    <th className="py-2.5 pr-3 font-semibold">Aktor & Target</th>
                    <th className="py-2.5 pr-3 font-semibold">Attack Vector</th>
                    <th className="py-2.5 pr-3 font-semibold">Severity</th>
                    <th className="py-2.5 pr-3 font-semibold">Mitigasi Terimplementasi</th>
                    <th className="py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredThreats.map((t) => (
                    <tr key={t.id} className="align-top">
                      <td className="py-3 pr-3 font-bold text-brand-dark">{t.id}</td>
                      <td className="py-3 pr-3 font-semibold text-brand">{t.category}</td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-brand-dark">{t.target}</p>
                        <p className="text-[11px] text-brand-dark/55">{t.actor}</p>
                      </td>
                      <td className="py-3 pr-3 text-brand-dark/80">{t.vector}</td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                            SEVERITY_BADGE[t.severity] || SEVERITY_BADGE.Medium
                          }`}
                        >
                          {t.severity}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-brand-dark/80">{t.mitigation}</td>
                      <td className="py-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-0.5 text-[11px] font-bold text-brand-dark">
                          <CheckCircle2 size={11} />
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RBAC & ABAC */}
      {activeTab === "rbac" && (
        <div className="space-y-6">
          {/* Interactive ABAC Simulator */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-brand-dark">
              Simulator Policy Engine (RBAC + ABAC)
            </h2>
            <p className="mt-1 text-xs text-brand-dark/60">
              Uji evaluasi akses berdasarkan kombinasi Role (RBAC), Atribut Kelas Guru (`assignedClasses`), dan Atribut Jam Operasional (`06:00–17:00`).
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-dark">
                  Subject Role
                </label>
                <select
                  value={simRole}
                  onChange={(e) => setSimRole(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-brand-dark"
                >
                  {Object.values(ROLES).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-dark">
                  Action (Permission)
                </label>
                <select
                  value={simAction}
                  onChange={(e) => setSimAction(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-brand-dark"
                >
                  {Object.entries(ACTION_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label} ({key})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-dark">
                  Resource Class
                </label>
                <select
                  value={simClass}
                  onChange={(e) => setSimClass(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-brand-dark"
                >
                  <option value="X-A">X-A</option>
                  <option value="X-B">X-B</option>
                  <option value="XI-IPA">XI-IPA (Wali Kelas Guru)</option>
                  <option value="XII-IPS">XII-IPS</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-dark">
                  Environment Hour (WIB)
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={simHour}
                  onChange={(e) => setSimHour(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-brand-dark"
                />
              </div>
            </div>

            {simAction === "attendance:manual" && simRole === ROLES.OPERATOR && (
              <div className="mt-3">
                <label className="mb-1 block text-xs font-semibold text-brand-dark">
                  Alasan Override (wajib &ge; 5 karakter jika di luar jam 06:00–17:00)
                </label>
                <input
                  type="text"
                  value={simNote}
                  onChange={(e) => setSimNote(e.target.value)}
                  placeholder="Contoh: Surat izin resmi dari wali murid"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-brand-dark"
                />
              </div>
            )}

            <div
              className={`mt-4 flex items-start gap-3 rounded-xl border p-4 ${
                simDecision.allowed
                  ? "border-emerald-200 bg-brand-light/40 text-brand-dark"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              {simDecision.allowed ? (
                <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-brand" />
              ) : (
                <XCircle size={20} className="mt-0.5 shrink-0 text-red-600" />
              )}
              <div className="text-xs">
                <p className="font-bold">
                  Keputusan: {simDecision.allowed ? "ALLOW" : "DENY"} ({simDecision.ruleType})
                </p>
                <p className="mt-0.5">{simDecision.reason}</p>
              </div>
            </div>
          </div>

          {/* RBAC Matrix */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-brand-dark">
              Matriks Izin RBAC per Aktor
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-brand-dark/60">
                    <th className="py-2 pr-4 font-semibold">Permission</th>
                    <th className="py-2 px-3 text-center font-semibold">Admin</th>
                    <th className="py-2 px-3 text-center font-semibold">Operator TU</th>
                    <th className="py-2 px-3 text-center font-semibold">Guru (Scoped)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Object.entries(ACTION_LABELS).map(([perm, label]) => (
                    <tr key={perm}>
                      <td className="py-2.5 pr-4">
                        <span className="font-semibold text-brand-dark">{label}</span>{" "}
                        <code className="text-[11px] text-brand-dark/50">({perm})</code>
                      </td>
                      {[ROLES.ADMIN, ROLES.OPERATOR, ROLES.GURU].map((role) => {
                        const has = ROLE_PERMISSIONS[role].includes(perm);
                        return (
                          <td key={role} className="py-2.5 px-3 text-center">
                            {has ? (
                              <CheckCircle2 size={16} className="mx-auto text-brand" />
                            ) : (
                              <XCircle size={16} className="mx-auto text-slate-300" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: OAUTH 2.0 & OIDC */}
      {activeTab === "oidc" && (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-bold text-brand-dark">
                Status Sesi OAuth 2.0 & OpenID Connect (PKCE S256)
              </h2>
              <p className="mt-1 text-xs text-brand-dark/65">
                Metode Login Aktif:{" "}
                <span className="rounded-full bg-brand-light px-2.5 py-0.5 font-bold text-brand-dark">
                  {authMethod === "oauth2_oidc_pkce"
                    ? "OAuth 2.0 + OIDC (Authorization Code + PKCE)"
                    : "Login Standar (PBKDF2 + JWT HS256)"}
                </span>
              </p>
              <p className="mt-1 text-xs text-brand-dark/55">
                Issuer: <code>{OIDC_CONFIG.issuer}</code> · Client ID:{" "}
                <code>{OIDC_CONFIG.clientId}</code>
              </p>
            </div>
            <button
              type="button"
              onClick={handleTriggerOidc}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-dark"
            >
              <KeyRound size={15} />
              Uji Alur OAuth 2.0 / OIDC (PKCE)
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Access Token Inspector */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-brand-dark">Access Token (JWT HS256)</h3>
                {accessVerification?.valid ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-0.5 text-[11px] font-bold text-brand-dark">
                    <ShieldCheck size={12} /> Signature Valid
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                    <AlertTriangle size={12} /> {accessVerification?.reason || "Tidak Valid"}
                  </span>
                )}
              </div>
              <pre className="mt-3 max-h-72 overflow-auto rounded-xl bg-slate-900 p-3.5 text-[11px] text-emerald-300">
                {decodedAccess
                  ? JSON.stringify(decodedAccess, null, 2)
                  : "Tidak ada JWT access_token."}
              </pre>
            </div>

            {/* ID Token Inspector */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-brand-dark">
                  OIDC ID Token (Klaim Identitas & Nonce)
                </h3>
                {idToken ? (
                  idVerification?.valid ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-0.5 text-[11px] font-bold text-brand-dark">
                      <ShieldCheck size={12} /> Valid & Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                      Invalid
                    </span>
                  )
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    Hanya terbit via SSO OIDC
                  </span>
                )}
              </div>
              <pre className="mt-3 max-h-72 overflow-auto rounded-xl bg-slate-900 p-3.5 text-[11px] text-sky-300">
                {decodedId
                  ? JSON.stringify(decodedId, null, 2)
                  : "Silakan klik 'Uji Alur OAuth 2.0 / OIDC (PKCE)' untuk menerbitkan OIDC id_token dengan claim nonce."}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ENCRYPTION & AUDIT TRAIL */}
      {activeTab === "crypto" && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-brand-dark/60">Password Hashing</p>
              <p className="mt-1 text-base font-bold text-brand-dark">PBKDF2-HMAC-SHA256</p>
              <p className="mt-1 text-xs text-brand-dark/70">
                100.000 iterasi + 16-byte random salt untuk akun pengguna.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-brand-dark/60">Enkripsi PII Storage</p>
              <p className="mt-1 text-base font-bold text-brand-dark">AES-256-GCM (Web Crypto)</p>
              <p className="mt-1 text-xs text-brand-dark/70">
                IV 12-byte acak untuk <code>parentPhone</code> & <code>kioskPin</code>.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-brand-dark/60">Sampel Ciphertext di localStorage</p>
              <p className="mt-1 truncate font-mono text-xs font-bold text-brand">
                {rawEncryptedSample?.parentPhone || "Belum dimodifikasi (akan terenkripsi saat simpan)"}
              </p>
              <p className="mt-1 text-xs text-brand-dark/60">
                Masking UI: {maskSensitive("081220114401")}
              </p>
            </div>
          </div>

          {/* Audit Trail Chain */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-brand-dark">
                  Tamper-Evident Audit Trail (SHA-256 Hash Chaining)
                </h2>
                <p className="text-xs text-brand-dark/60">
                  Setiap entri terikat ke hash entri sebelumnya. Coba ubah satu huruf di{" "}
                  <code>localStorage[&quot;sikece_admin_v1_audit_logs_chain&quot;]</code> lalu klik Verifikasi!
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleVerifyChain}
                  disabled={verifyingChain}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
                >
                  <RefreshCw size={14} className={verifyingChain ? "animate-spin" : ""} />
                  Verifikasi Integritas Chain
                </button>
                <button
                  type="button"
                  onClick={handleExportAudit}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-brand-dark hover:bg-brand-surface"
                >
                  <Download size={14} />
                  Ekspor JSON
                </button>
              </div>
            </div>

            {chainStatus && (
              <div
                className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                  chainStatus.valid
                    ? "border-emerald-200 bg-brand-light/40 text-brand-dark"
                    : "border-red-200 bg-red-50 text-red-800"
                }`}
              >
                {chainStatus.valid ? (
                  <FileCheck2 size={18} className="mt-0.5 shrink-0 text-brand" />
                ) : (
                  <AlertTriangle size={18} className="mt-0.5 shrink-0 text-red-600" />
                )}
                <div>
                  <p className="font-bold">
                    {chainStatus.valid
                      ? `INTEGRITAS TERVERIFIKASI (${chainStatus.total} entri)`
                      : `PERINGATAN: RANTAI AUDIT RUSAK PADA INDEKS #${chainStatus.brokenAtIndex}`}
                  </p>
                  <p className="mt-0.5">{chainStatus.reason}</p>
                </div>
              </div>
            )}

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-brand-dark/60">
                    <th className="py-2 pr-3 font-semibold">#</th>
                    <th className="py-2 pr-3 font-semibold">Waktu</th>
                    <th className="py-2 pr-3 font-semibold">Aktor</th>
                    <th className="py-2 pr-3 font-semibold">Aksi & Detail</th>
                    <th className="py-2 pr-3 font-semibold">Keputusan</th>
                    <th className="py-2 font-semibold">Hash SHA-256</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditEntries.slice(0, 30).map((entry) => (
                    <tr key={entry.id} className="align-top">
                      <td className="py-2.5 pr-3 font-mono font-bold text-brand-dark/70">
                        {entry.index}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap text-brand-dark/70">
                        {entry.timestamp}
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-brand-dark">{entry.actorName || entry.actor}</p>
                        <p className="text-[11px] text-brand-dark/55">{entry.actorRole || entry.role}</p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-brand-dark">{entry.action}</p>
                        <p className="text-brand-dark/75">{entry.detail}</p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            entry.decision === "DENY"
                              ? "bg-red-100 text-red-700"
                              : "bg-brand-light text-brand-dark"
                          }`}
                        >
                          {entry.decision || "ALLOW"}
                        </span>
                      </td>
                      <td className="py-2.5 font-mono text-[10px] text-brand-dark/65">
                        <div>H: {entry.hash?.slice(0, 14)}...</div>
                        <div>P: {entry.prevHash?.slice(0, 14)}...</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
