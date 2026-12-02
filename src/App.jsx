import { Routes, Route } from "react-router-dom";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import { ProtectedRoute } from "./context/AuthContext";

import LoginAdmin from "./pages/LoginAdmin";
import AdminDashboard from "./pages/AdminDashboard";
import ScanPresensi from "./pages/ScanPresensi";
import DaftarMurid from "./pages/DaftarMurid";
import DetailMurid from "./pages/DetailMurid";
import ImportMurid from "./pages/ImportMurid";
import ManajemenKelas from "./pages/ManajemenKelas";
import HistoryPresensi from "./pages/HistoryPresensi";
import RekapLaporan from "./pages/RekapLaporan";
import PengaturanSistem from "./pages/PengaturanSistem";
import ProfilAdmin from "./pages/ProfilAdmin";
import PanduanOperasional from "./pages/PanduanOperasional";
import Forbidden403 from "./pages/Forbidden403";
import NotFound404 from "./pages/NotFound404";

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        {/* Publik */}
        <Route path="/login" element={<LoginAdmin />} />

        {/* Operasional */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <ScanPresensi />
            </ProtectedRoute>
          }
        />
        <Route
          path="/scan"
          element={
            <ProtectedRoute>
              <ScanPresensi />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* Data Master */}
        <Route
          path="/daftar-murid"
          element={
            <ProtectedRoute>
              <DaftarMurid />
            </ProtectedRoute>
          }
        />
        <Route
          path="/daftar-murid/import"
          element={
            <ProtectedRoute>
              <ImportMurid />
            </ProtectedRoute>
          }
        />
        <Route
          path="/daftar-murid/:nis"
          element={
            <ProtectedRoute>
              <DetailMurid />
            </ProtectedRoute>
          }
        />
        <Route
          path="/kelas"
          element={
            <ProtectedRoute>
              <ManajemenKelas />
            </ProtectedRoute>
          }
        />

        {/* Presensi & Laporan */}
        <Route
          path="/history-presensi"
          element={
            <ProtectedRoute>
              <HistoryPresensi />
            </ProtectedRoute>
          }
        />
        <Route
          path="/rekap-laporan"
          element={
            <ProtectedRoute>
              <RekapLaporan />
            </ProtectedRoute>
          }
        />

        {/* Sistem & Akun */}
        <Route
          path="/pengaturan"
          element={
            <ProtectedRoute>
              <PengaturanSistem />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profil"
          element={
            <ProtectedRoute>
              <ProfilAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/panduan"
          element={
            <ProtectedRoute>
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
