import React from "react";
import { AlertOctagon, RefreshCw, Home } from "lucide-react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "Terjadi kesalahan tak terduga pada antarmuka.",
    };
  }

  componentDidCatch(error, info) {
    // Log ke konsol untuk keperluan debugging developer
    console.error("SIKECE ErrorBoundary menangkap error:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = "/dashboard";
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-brand-surface p-6">
          <div className="w-full max-w-md rounded-xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertOctagon size={28} />
            </span>
            <h1 className="mt-4 text-xl font-extrabold text-brand-dark">
              Terjadi Gangguan Tampilan
            </h1>
            <p className="mt-2 text-sm text-brand-dark/65">
              Aplikasi mengalami error runtime sehingga halaman tidak dapat ditampilkan. Data lokal Anda tetap aman.
            </p>
            {this.state.errorMessage && (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {this.state.errorMessage}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
              >
                <RefreshCw size={16} />
                Muat Ulang
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-brand-dark transition-colors hover:bg-brand-surface"
              >
                <Home size={16} />
                Ke Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
