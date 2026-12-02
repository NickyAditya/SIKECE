import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ShieldCheck,
  KeyRound,
  Lock,
  User,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import { school } from "../data/dummyData";
import {
  authenticateAndIssueAuthCode,
  OIDC_CONFIG,
} from "../security/oidcProvider";
import { checkLoginRateLimit } from "../security/rateLimit";

const DEMO_OIDC_USERS = [
  { label: "Admin TU", username: "admin", pass: "admin123", scopeInfo: "Full Access (L3)" },
  { label: "Operator TU", username: "operator", pass: "operator123", scopeInfo: "Operasional (L2)" },
  { label: "Guru (XI-IPA)", username: "guru", pass: "guru123", scopeInfo: "Scoped ABAC (L1)" },
];

export default function OAuthAuthorize() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const oauthParams = useMemo(
    () => ({
      responseType: searchParams.get("response_type") || "code",
      clientId: searchParams.get("client_id") || OIDC_CONFIG.clientId,
      redirectUri: searchParams.get("redirect_uri") || `${window.location.origin}/oauth/callback`,
      scope: searchParams.get("scope") || OIDC_CONFIG.defaultScope,
      state: searchParams.get("state") || "",
      nonce: searchParams.get("nonce") || "",
      codeChallenge: searchParams.get("code_challenge") || "",
      codeChallengeMethod: searchParams.get("code_challenge_method") || "S256",
    }),
    [searchParams]
  );

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [consentApproved, setConsentApproved] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const rateLimit = checkLoginRateLimit();

  const handleAuthorize = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!consentApproved) {
      setErrorMsg("Anda harus menyetujui izin scope OpenID Connect untuk melanjutkan.");
      return;
    }

    if (!identifier.trim() || !password) {
      setErrorMsg("Username/NIP dan kata sandi wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const { code, state } = await authenticateAndIssueAuthCode({
        identifier: identifier.trim(),
        password,
        clientId: oauthParams.clientId,
        redirectUri: oauthParams.redirectUri,
        scope: oauthParams.scope,
        state: oauthParams.state,
        nonce: oauthParams.nonce,
        codeChallenge: oauthParams.codeChallenge,
        codeChallengeMethod: oauthParams.codeChallengeMethod,
      });

      const callbackParams = new URLSearchParams({ code, state });
      navigate(`/oauth/callback?${callbackParams.toString()}`, { replace: true });
    } catch (err) {
      setErrorMsg(err.message || "Otorisasi OIDC gagal.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-surface px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-dark/70 hover:text-brand-dark"
          >
            <ArrowLeft size={14} />
            Kembali ke Login Standar
          </button>
          <span className="rounded-full bg-brand-light px-3 py-1 text-[11px] font-bold text-brand-dark">
            OAuth 2.0 + OIDC IdP (PKCE S256)
          </span>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
          <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-dark text-brand-light">
              <KeyRound size={22} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-brand-dark">
                SIKECE Identity Provider (SSO)
              </h1>
              <p className="text-xs text-brand-dark/65">
                Issuer: <code className="rounded bg-brand-surface px-1 py-0.5">{OIDC_CONFIG.issuer}</code>
              </p>
            </div>
          </div>

          {/* Info Parameter PKCE & Consent */}
          <div className="mt-4 rounded-xl border border-emerald-200/80 bg-brand-surface/70 p-3.5 text-xs">
            <p className="font-semibold text-brand-dark">
              Aplikasi meminta izin akses (OAuth 2.0 Authorization Request):
            </p>
            <div className="mt-2 grid grid-cols-1 gap-1.5 text-[11px] text-brand-dark/75 sm:grid-cols-2">
              <p>
                <span className="font-semibold">client_id:</span> {oauthParams.clientId}
              </p>
              <p>
                <span className="font-semibold">method:</span> PKCE ({oauthParams.codeChallengeMethod})
              </p>
              <p className="truncate">
                <span className="font-semibold">state:</span> {oauthParams.state || "-"}
              </p>
              <p className="truncate">
                <span className="font-semibold">code_challenge:</span>{" "}
                {oauthParams.codeChallenge ? `${oauthParams.codeChallenge.slice(0, 18)}...` : "-"}
              </p>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {oauthParams.scope.split(" ").map((sc) => (
                <span
                  key={sc}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-brand"
                >
                  <CheckCircle2 size={11} />
                  {sc}
                </span>
              ))}
            </div>
          </div>

          {(errorMsg || rateLimit.blocked) && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <span>{errorMsg || rateLimit.message}</span>
            </div>
          )}

          <form onSubmit={handleAuthorize} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="oidc-identifier"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Username atau NIP ({school.name})
              </label>
              <div className="relative">
                <User
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-dark/40"
                />
                <input
                  id="oidc-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin / operator / guru"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-brand-dark outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="oidc-password"
                className="mb-1.5 block text-xs font-semibold text-brand-dark"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <Lock
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-dark/40"
                />
                <input
                  id="oidc-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-brand-dark outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200/80 p-3 text-xs text-brand-dark/80">
              <input
                type="checkbox"
                checked={consentApproved}
                onChange={(e) => setConsentApproved(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
              />
              <span>
                Saya menyetujui <strong>SIKECE Dashboard</strong> mengakses klaim identitas OpenID Connect (profil, email, role, dan atribut kelas ABAC).
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting || rateLimit.blocked}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ShieldCheck size={16} />
              {submitting ? "Menerbitkan Authorization Code..." : "Izinkan & Lanjutkan (OIDC)"}
            </button>
          </form>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-brand-dark/55">
              Pilih Akun Aktor Pengujian OIDC
            </p>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_OIDC_USERS.map((u) => (
                <button
                  key={u.username}
                  type="button"
                  onClick={() => {
                    setIdentifier(u.username);
                    setPassword(u.pass);
                    setErrorMsg("");
                  }}
                  className="rounded-xl border border-slate-200/80 bg-brand-surface/60 px-2.5 py-2 text-left transition-colors hover:border-brand/40 hover:bg-brand-light/60"
                >
                  <p className="text-xs font-bold text-brand-dark">{u.label}</p>
                  <p className="text-[10px] text-brand-dark/60">{u.scopeInfo}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
