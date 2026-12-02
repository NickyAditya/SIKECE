/**
 * Utilitas murni untuk perhitungan status presensi, format tanggal Indonesia,
 * dan ekstraksi inisial nama secara aman.
 */

const HARI_ID = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const BULAN_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const BULAN_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

/**
 * Mengembalikan tanggal lokal hari ini dalam format YYYY-MM-DD.
 */
export function getTodayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Mengembalikan jam lokal saat ini dalam format HH:MM:SS.
 */
export function getCurrentTimeWIB() {
  const d = new Date();
  return [
    String(d.getHours()).padStart(2, "0"),
    String(d.getMinutes()).padStart(2, "0"),
    String(d.getSeconds()).padStart(2, "0"),
  ].join(":");
}

/**
 * Memformat tanggal YYYY-MM-DD menjadi "Kamis, 2 Desember 2026".
 */
export function formatDateLongIndo(isoDate) {
  if (!isoDate) return "—";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dateObj = new Date(y, m - 1, d);
  return `${HARI_ID[dateObj.getDay()]}, ${d} ${BULAN_ID[m - 1]} ${y}`;
}

/**
 * Memformat tanggal YYYY-MM-DD menjadi "02 Des 2026".
 */
export function formatDateShortIndo(isoDate) {
  if (!isoDate) return "—";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return `${String(d).padStart(2, "0")} ${BULAN_SHORT_ID[m - 1]} ${y}`;
}

/**
 * Ekstraksi inisial yang aman dari nama kosong, spasi ganda, atau karakter non-alfabet.
 */
export function getInitials(fullName) {
  if (!fullName || typeof fullName !== "string") return "?";
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/**
 * Mengonversi string waktu "HH:MM" atau "HH:MM:SS" menjadi total detik sejak 00:00:00.
 */
export function timeToSeconds(timeStr) {
  if (!timeStr || typeof timeStr !== "string") return null;
  const parts = timeStr.trim().split(":").map(Number);
  if (parts.length < 2 || parts.some((n) => Number.isNaN(n))) return null;
  const [h, m, s = 0] = parts;
  return h * 3600 + m * 60 + s;
}

/**
 * Menentukan status kehadiran ("Tepat Waktu" vs "Terlambat") berdasarkan jam masuk + toleransi.
 */
export function computeAttendanceStatus(
  scanTime,
  jamMasuk = "07:00",
  toleransiMenit = 0
) {
  const scanSec = timeToSeconds(scanTime);
  const startSec = timeToSeconds(jamMasuk);
  if (scanSec === null || startSec === null) return "Tepat Waktu";
  const thresholdSec = startSec + Math.max(0, Number(toleransiMenit) || 0) * 60;
  return scanSec <= thresholdSec ? "Tepat Waktu" : "Terlambat";
}

/**
 * Menghitung jumlah menit keterlambatan dibanding jam masuk.
 */
export function getLateMinutes(scanTime, jamMasuk = "07:00") {
  const scanSec = timeToSeconds(scanTime);
  const startSec = timeToSeconds(jamMasuk);
  if (scanSec === null || startSec === null || scanSec <= startSec) return 0;
  return Math.ceil((scanSec - startSec) / 60);
}

/**
 * Menghitung ringkasan kehadiran hari ini dari daftar murid & catatan presensi hari ini.
 */
export function getAttendanceSummary(studentsList = [], todayRecords = []) {
  const activeStudents = studentsList.filter((s) => s.active !== false);
  const total = activeStudents.length;
  const recordByNis = new Map();
  todayRecords.forEach((rec) => {
    recordByNis.set(rec.nis, rec);
  });

  let onTime = 0;
  let late = 0;
  let izin = 0;
  let sakit = 0;
  let alpa = 0;

  activeStudents.forEach((student) => {
    const rec = recordByNis.get(student.nis);
    if (!rec) return;
    switch (rec.status) {
      case "Tepat Waktu":
        onTime += 1;
        break;
      case "Terlambat":
        late += 1;
        break;
      case "Izin":
        izin += 1;
        break;
      case "Sakit":
        sakit += 1;
        break;
      case "Alpa":
        alpa += 1;
        break;
      default:
        break;
    }
  });

  const attended = onTime + late;
  const accounted = attended + izin + sakit + alpa;
  const pending = Math.max(0, total - accounted);
  const rate = total === 0 ? 0 : Math.round((attended / total) * 1000) / 10;

  return {
    total,
    attended,
    onTime,
    late,
    izin,
    sakit,
    alpa,
    pending,
    rate,
  };
}
