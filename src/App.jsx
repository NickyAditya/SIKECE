import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import { ProtectedRoute, useAuth } from "./context/AuthContext";

import LoginAdmin from "./pages/LoginAdmin";
import OAuthAuthorize from "./pages/OAuthAuthorize";
import OAuthCallback from "./pages/OAuthCallback";
import AdminDashboard from "./pages/AdminDashboard";
import DaftarMurid from "./pages/DaftarMurid";
import ImportMurid from "./pages/ImportMurid";
import ManajemenKelas from "./pages/ManajemenKelas";
import HistoryPresensi from "./pages/HistoryPresensi";
import ProfilAdmin from "./pages/ProfilAdmin";
import PanduanOperasional from "./pages/PanduanOperasional";
import Forbidden403 from "./pages/Forbidden403";
import NotFound404 from "./pages/NotFound404";

// Lazy-loaded heavy pages untuk menjaga ukuran chunk awal tetap ringan
const ScanPresensi = lazy(() => import("./pages/ScanPresensi"));
const DetailMurid = lazy(() => import("./pages/DetailMurid"));
const RekapLaporan = lazy(() => import("./pages/RekapLaporan"));
const PengaturanSistem = lazy(() => import("./pages/PengaturanSistem"));
const SecurityCenter = lazy(() => import("./pages/SecurityCenter"));

function PageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-surface">
      <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-8 py-6 shadow-sm">
        <span className="h-7 w-7 animate-spin rounded-full border-2 border-brand-light border-t-brand" />
        <p className="text-sm font-medium text-brand-dark/70">Memuat halaman...</p>
      </div>
    </div>
  );
}

/**
 * Pengarah cerdas untuk rute root "/":
 * - Guru -> otomatis diarahkan ke /dashboard (tidak memicu 403)
 * - Admin -> menampilkan layar ScanPresensi
 */
function RoleBasedIndex() {
  const { user } = useAuth();
  if (user?.role === "Guru") {
    return <Navigate to="/dashboard" replace />;
  }
  return <ScanPresensi />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Publik & OAuth 2.0 / OIDC */}
          <Route path="/login" element={<LoginAdmin />} />
          <Route path="/oauth/authorize" element={<OAuthAuthorize />} />
          <Route path="/oauth/callback" element={<OAuthCallback />} />

          {/* Operasional */}
          <Route
            path="/"
            element={
              <ProtectedRoute allowedRoles={["Admin", "Guru"]}>
                <RoleBasedIndex />
              </ProtectedRoute>
            }
          />
          <Route
            path="/scan"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <ScanPresensi />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={["Admin", "Guru"]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* Data Master */}
          <Route
            path="/daftar-murid"
            element={
              <ProtectedRoute allowedRoles={["Admin", "Guru"]}>
                <DaftarMurid />
              </ProtectedRoute>
            }
          />
          <Route
            path="/daftar-murid/import"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <ImportMurid />
              </ProtectedRoute>
            }
          />
          <Route
            path="/daftar-murid/:nis"
            element={
              <ProtectedRoute allowedRoles={["Admin", "Guru"]}>
                <DetailMurid />
              </ProtectedRoute>
            }
          />
          <Route
            path="/kelas"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <ManajemenKelas />
              </ProtectedRoute>
            }
          />

          {/* Presensi & Laporan */}
          <Route
            path="/history-presensi"
            element={
              <ProtectedRoute allowedRoles={["Admin", "Guru"]}>
                <HistoryPresensi />
              </ProtectedRoute>
            }
          />
          <Route
            path="/rekap-laporan"
            element={
              <ProtectedRoute allowedRoles={["Admin", "Guru"]}>
                <RekapLaporan />
              </ProtectedRoute>
            }
          />

          {/* Sistem, Keamanan & Akun */}
          <Route
            path="/pengaturan"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <PengaturanSistem />
              </ProtectedRoute>
            }
          />
          <Route
            path="/security"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <SecurityCenter />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profil"
            element={
              <ProtectedRoute allowedRoles={["Admin", "Guru"]}>
                <ProfilAdmin />
              </ProtectedRoute>
            }
          />
          <Route
            path="/panduan"
            element={
              <ProtectedRoute allowedRoles={["Admin", "Guru"]}>
                <PanduanOperasional />
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="/unauthorized" element={<Forbidden403 />} />
          <Route path="*" element={<NotFound404 />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
