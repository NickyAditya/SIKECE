import { getTodayISO } from "../utils/attendanceUtils";

/**
 * Data simulasi lengkap SIKECE — MA Sirnamiskin Bandung.
 * Digunakan sebagai data awal localStorage ketika backend FastAPI belum aktif.
 * Seluruh metode presensi menggunakan Face Recognition atau Input Manual (Admin).
 */

export const school = {
  foundation: "YAYASAN PENDIDIKAN ISLAM PONDOK PESANTREN",
  name: "MA Sirnamiskin",
  fullName: "Madrasah Aliyah Sirnamiskin Bandung",
  tagline: "SISTEM PRESENSI WAJAH SEKOLAH",
  address: "Jl. Raya Kopo No. 429-433, Kb. Lega, Kec. Bojongloa Kidul, Kota Bandung, Jawa Barat 40235",
  phone: "(022) 5204812",
  email: "tu@masirnamiskin.sch.id",
  headmaster: "Drs. H. Ahmad Syarifudin, M.Pd.I",
  headmasterNip: "196805141994031004",
  tuCoordinator: "Dewi Nurhayati, S.Pd.",
  tuNip: "198904122015032001",
  footerNote: "Presensi yang tertib, belajar lebih baik.",
  year: 2026,
};

export const initialSettings = {
  jamMasuk: "07:00",
  toleransiMenit: 5,
  enableCheckout: false,
  jamPulang: "14:30",
  kioskPin: "1234",
  academicYear: "2026/2027",
  semester: "Ganjil",
  sessionLabel: "Sesi Pagi",
  recognitionThreshold: 0.9,
  schoolLat: -6.949792172157602,
  schoolLng: 107.58710461473395,
  geofenceRadiusMeters: 400,
  enforceGeofenceForGuru: true,
};

export const initialClasses = [
  {
    id: "cls-xi-ipa",
    name: "XI-IPA",
    grade: "XI",
    homeroomTeacher: "Ust. Hendra Wijaya, S.Si.",
    academicYear: "2026/2027",
    semester: "Ganjil",
  },
  {
    id: "cls-xa",
    name: "X-A",
    grade: "X",
    homeroomTeacher: "Dewi Nurhayati, S.Pd.",
    academicYear: "2026/2027",
    semester: "Ganjil",
  },
  {
    id: "cls-xb",
    name: "X-B",
    grade: "X",
    homeroomTeacher: "M. Ridwan Fauzi, S.Pd.I.",
    academicYear: "2026/2027",
    semester: "Ganjil",
  },
  {
    id: "cls-xii-ips",
    name: "XII-IPS",
    grade: "XII",
    homeroomTeacher: "Siti Rahmawati, M.Pd.",
    academicYear: "2026/2027",
    semester: "Ganjil",
  },
];

// Placeholder avatar SVG data URLs ringan untuk sampel wajah terdaftar di mode simulasi
function makeFaceSamplePlaceholder(label, initials, bg = "#173528") {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'><rect width='240' height='240' rx='20' fill='${bg}'/><circle cx='120' cy='92' r='36' fill='#E3F3D1' fill-opacity='0.22'/><path d='M62 194c8-34 32-52 58-52s50 18 58 52' fill='#E3F3D1' fill-opacity='0.18'/><text x='120' y='103' text-anchor='middle' font-family='Inter,Arial,sans-serif' font-size='32' font-weight='700' fill='#E3F3D1'>${initials}</text><rect x='44' y='198' width='152' height='26' rx='13' fill='#1F6B3D'/><text x='120' y='215' text-anchor='middle' font-family='Inter,Arial,sans-serif' font-size='11' font-weight='600' fill='#FFFFFF'>${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function buildRegisteredSamples(initials) {
  return {
    front: makeFaceSamplePlaceholder("Pose Depan", initials, "#173528"),
    left: makeFaceSamplePlaceholder("Serong Kiri", initials, "#1D4433"),
    right: makeFaceSamplePlaceholder("Serong Kanan", initials, "#1A3D2E"),
  };
}

export const initialStudents = [
  {
    nis: "152023046",
    name: "Rafi",
    gender: "L",
    className: "XI-IPA",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("RF"),
    faceUpdatedAt: getTodayISO(0),
    parentPhone: "",
  },
  {
    nis: "152023053",
    name: "Naufal",
    gender: "L",
    className: "XI-IPA",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("NF"),
    faceUpdatedAt: getTodayISO(0),
    parentPhone: "",
  },
  {
    nis: "152023061",
    name: "Bakti",
    gender: "L",
    className: "XI-IPA",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("BK"),
    faceUpdatedAt: getTodayISO(0),
    parentPhone: "",
  },
  {
    nis: "152023065",
    name: "Nicky",
    gender: "L",
    className: "XI-IPA",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("NK"),
    faceUpdatedAt: getTodayISO(0),
    parentPhone: "",
  },
];

export function buildInitialAttendanceRecords() {
  return [];
}

export const initialHolidays = [
  {
    id: "hol-1",
    date: "2026-08-17",
    title: "Hari Kemerdekaan Republik Indonesia",
    category: "Libur Nasional",
  },
  {
    id: "hol-2",
    date: "2026-10-22",
    title: "Peringatan Hari Santri Nasional (Kegiatan Pesantren)",
    category: "Agenda Pesantren",
  },
  {
    id: "hol-3",
    date: "2026-12-25",
    title: "Libur Akhir Semester Ganjil",
    category: "Libur Akademik",
  },
];

export const initialUsers = [
  {
    id: "usr-1",
    username: "admin",
    nip: "198904122015032001",
    name: "Dewi Nurhayati, S.Pd.",
    role: "Admin",
    position: "Kepala Staf TU & Admin SIKECE",
    department: "Tata Usaha",
    assignedClasses: ["*"],
    clearanceLevel: 3,
    mfaEnabled: true,
    email: "dewi.nurhayati@masirnamiskin.sch.id",
    active: true,
    passwordHash: "admin123",
  },
  {
    id: "usr-3",
    username: "guru1",
    nip: "198702152014021002",
    name: "Ust. Hendra Wijaya, S.Si.",
    role: "Guru",
    position: "Wali Kelas XI-IPA & Pengampu X-A",
    department: "Akademik",
    assignedClasses: ["XI-IPA", "X-A"],
    clearanceLevel: 1,
    mfaEnabled: false,
    email: "hendra.wijaya@masirnamiskin.sch.id",
    active: true,
    passwordHash: "guru123",
  },
  {
    id: "usr-4",
    username: "guru2",
    nip: "199106182018032005",
    name: "Siti Rahmawati, M.Pd.",
    role: "Guru",
    position: "Wali Kelas XII-IPS & Pengampu X-B",
    department: "Akademik",
    assignedClasses: ["X-B", "XII-IPS"],
    clearanceLevel: 1,
    mfaEnabled: false,
    email: "siti.rahmawati@masirnamiskin.sch.id",
    active: true,
    passwordHash: "guru234",
  },
];

export const initialAuditLogs = [];
