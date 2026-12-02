import { Link } from "react-router-dom";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export default function Forbidden403() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-surface px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-warn-bg text-warn-text">
          <ShieldAlert size={28} />
        </span>
        <p className="mt-4 font-mono text-xs font-bold tracking-widest text-warn-text">
          ERROR 403 · AKSES DIBATASI
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-brand-dark">
          Anda Tidak Memiliki Izin
        </h1>
        <p className="mt-2 text-sm text-brand-dark/65">
          Peran akun Anda tidak diizinkan mengakses halaman ini. Hubungi Admin Tata Usaha MA Sirnamiskin bila membutuhkan peningkatan hak akses.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
          >
            <ArrowLeft size={16} />
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
