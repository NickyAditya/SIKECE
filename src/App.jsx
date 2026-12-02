import { Routes, Route } from "react-router-dom";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import { ProtectedRoute } from "./context/AuthContext";

import LoginAdmin from "./pages/LoginAdmin";
import OAuthAuthorize from "./pages/OAuthAuthorize";
import OAuthCallback from "./pages/OAuthCallback";
import AdminDashboard from "./pages/AdminDashboard";
import ScanPresensi from "./pages/ScanPresensi";
import DaftarMurid from "./pages/DaftarMurid";
import DetailMurid from "./pages/DetailMurid";
import ImportMurid from "./pages/ImportMurid";
import ManajemenKelas from "./pages/ManajemenKelas";
import HistoryPresensi from "./pages/HistoryPresensi";
import RekapLaporan from "./pages/RekapLaporan";
import PengaturanSistem from "./pages/PengaturanSistem";
import SecurityCenter from "./pages/SecurityCenter";
import ProfilAdmin from "./pages/ProfilAdmin";
import PanduanOperasional from "./pages/PanduanOperasional";
import Forbidden403 from "./pages/Forbidden403";
import NotFound404 from "./pages/NotFound404";

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        {/* Publik & OAuth 2.0 / OIDC */}
        <Route path="/login" element={<LoginAdmin />} />
        <Route path="/oauth/authorize" element={<OAuthAuthorize />} />
        <Route path="/oauth/callback" element={<OAuthCallback />} />

        {/* Operasional */}
        <Route
          path="/"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Operator TU"]}>
              <ScanPresensi />
            </ProtectedRoute>
          }
        />
        <Route
          path="/scan"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Operator TU"]}>
              <ScanPresensi />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Operator TU", "Guru"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* Data Master */}
        <Route
          path="/daftar-murid"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Operator TU", "Guru"]}>
              <DaftarMurid />
            </ProtectedRoute>
          }
        />
        <Route
          path="/daftar-murid/import"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Operator TU"]}>
              <ImportMurid />
            </ProtectedRoute>
          }
        />
        <Route
          path="/daftar-murid/:nis"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Operator TU", "Guru"]}>
              <DetailMurid />
            </ProtectedRoute>
          }
        />
        <Route
          path="/kelas"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Operator TU"]}>
              <ManajemenKelas />
            </ProtectedRoute>
          }
        />

        {/* Presensi & Laporan */}
        <Route
          path="/history-presensi"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Operator TU", "Guru"]}>
              <HistoryPresensi />
            </ProtectedRoute>
          }
        />
        <Route
          path="/rekap-laporan"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Operator TU", "Guru"]}>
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
            <ProtectedRoute allowedRoles={["Admin", "Operator TU", "Guru"]}>
              <SecurityCenter />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profil"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Operator TU", "Guru"]}>
              <ProfilAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/panduan"
          element={
            <ProtectedRoute allowedRoles={["Admin", "Operator TU", "Guru"]}>
              <PanduanOperasional />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="/unauthorized" element={<Forbidden403 />} />
        <Route path="*" element={<NotFound404 />} />
      </Routes>
    </ErrorBoundary>
  );
}
