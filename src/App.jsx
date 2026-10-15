import { Routes, Route } from "react-router-dom";
import ScanPresensi from "./pages/ScanPresensi";
import DaftarMurid from "./pages/DaftarMurid";
import HistoryPresensi from "./pages/HistoryPresensi";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ScanPresensi />} />
      <Route path="/daftar-murid" element={<DaftarMurid />} />
      <Route path="/history-presensi" element={<HistoryPresensi />} />
    </Routes>
  );
}
