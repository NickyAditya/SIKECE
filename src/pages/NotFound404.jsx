import { Link } from "react-router-dom";
import { Compass, ArrowLeft } from "lucide-react";

export default function NotFound404() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-surface px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-light text-brand-dark">
          <Compass size={28} />
        </span>
        <p className="mt-4 font-mono text-xs font-bold tracking-widest text-brand">
          ERROR 404
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-brand-dark">
          Halaman Tidak Ditemukan
        </h1>
        <p className="mt-2 text-sm text-brand-dark/65">
          Alamat URL yang Anda tuju tidak tersedia di dashboard SIKECE. Pastikan alamat sudah benar atau kembali ke beranda.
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
