import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { exchangeCodeForTokens } from "../security/oidcProvider";

export default function OAuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { completeOidcLogin } = useAuth();
  const { showToast } = useToast();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function handleCallback() {
      const code = searchParams.get("code");
      const state = searchParams.get("state");
      const oauthError = searchParams.get("error");

      if (oauthError) {
        if (active) setError(`OAuth Provider mengembalikan error: ${oauthError}`);
        return;
      }

      if (!code || !state) {
        if (active) setError("Parameter callback OAuth 2.0 (code / state) tidak lengkap.");
        return;
      }

      try {
        const tokenResponse = await exchangeCodeForTokens({ code, state });
        completeOidcLogin(tokenResponse);
        if (active) {
          showToast({
            type: "success",
            title: "SSO OIDC Berhasil",
            message: `Masuk sebagai ${tokenResponse.user.name} via PKCE S256.`,
          });
          navigate(tokenResponse.fromPath || "/dashboard", { replace: true });
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Pertukaran Authorization Code PKCE gagal.");
        }
      }
    }

    handleCallback();
    return () => {
      active = false;
    };
  }, [searchParams, completeOidcLogin, navigate, showToast]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-surface px-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200/80 bg-white p-6 text-center shadow-sm">
        {error ? (
          <div className="space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
              <AlertTriangle size={24} />
            </div>
            <h1 className="text-lg font-bold text-brand-dark">Callback OAuth 2.0 Ditolak</h1>
            <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
              {error}
            </p>
            <button
              type="button"
              onClick={() => navigate("/login", { replace: true })}
              className="w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Kembali ke Halaman Login
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-light text-brand">
              <ShieldCheck size={24} />
            </div>
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-brand-light border-t-brand" />
            <h1 className="text-base font-bold text-brand-dark">
              Memverifikasi PKCE & OIDC ID Token...
            </h1>
            <p className="text-xs text-brand-dark/60">
              Menukar Authorization Code dengan code_verifier (S256) dan memvalidasi signature JWT.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
