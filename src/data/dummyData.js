import { getTodayISO, computeAttendanceStatus } from "../utils/attendanceUtils";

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
};

export const initialClasses = [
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
    id: "cls-xi-ipa",
    name: "XI-IPA",
    grade: "XI",
    homeroomTeacher: "Ust. Hendra Wijaya, S.Si.",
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
    nis: "25261001",
    name: "Ahmad Fauzan",
    gender: "L",
    className: "X-A",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("AF"),
    faceUpdatedAt: getTodayISO(-14),
    parentPhone: "081220114401",
  },
  {
    nis: "25261002",
    name: "Aisyah Putri Ramadhani",
    gender: "P",
    className: "X-A",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("AP"),
    faceUpdatedAt: getTodayISO(-14),
    parentPhone: "081220114402",
  },
  {
    nis: "25261003",
    name: "Daffa Alfarizi",
    gender: "L",
    className: "X-A",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("DA"),
    faceUpdatedAt: getTodayISO(-12),
    parentPhone: "081220114403",
  },
  {
    nis: "25261004",
    name: "Fajar Maulana",
    gender: "L",
    className: "X-A",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("FM"),
    faceUpdatedAt: getTodayISO(-12),
    parentPhone: "081220114404",
  },
  {
    nis: "25261005",
    name: "Fatimah Zahra",
    gender: "P",
    className: "X-A",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("FZ"),
    faceUpdatedAt: getTodayISO(-10),
    parentPhone: "081220114405",
  },
  {
    nis: "25261006",
    name: "Muhammad Rizky",
    gender: "L",
    className: "X-A",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("MR"),
    faceUpdatedAt: getTodayISO(-10),
    parentPhone: "081220114406",
  },
  {
    nis: "25261007",
    name: "Nabila Khairunnisa",
    gender: "P",
    className: "X-A",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("NK"),
    faceUpdatedAt: getTodayISO(-9),
    parentPhone: "081220114407",
  },
  {
    nis: "25261008",
    name: "Nurul Aulia",
    gender: "P",
    className: "X-A",
    active: true,
    faceStatus: "incomplete",
    faceSamples: {
      front: makeFaceSamplePlaceholder("Pose Depan", "NA", "#173528"),
      left: null,
      right: null,
    },
    faceUpdatedAt: getTodayISO(-8),
    parentPhone: "081220114408",
  },
  {
    nis: "25261009",
    name: "Rafi Pratama",
    gender: "L",
    className: "X-A",
    active: true,
    faceStatus: "unregistered",
    faceSamples: { front: null, left: null, right: null },
    faceUpdatedAt: null,
    parentPhone: "081220114409",
  },
  {
    nis: "25261010",
    name: "Salma Salsabila",
    gender: "P",
    className: "X-B",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("SS"),
    faceUpdatedAt: getTodayISO(-7),
    parentPhone: "081220114410",
  },
  {
    nis: "25261011",
    name: "Siti Nurhaliza",
    gender: "P",
    className: "X-B",
    active: true,
    faceStatus: "unregistered",
    faceSamples: { front: null, left: null, right: null },
    faceUpdatedAt: null,
    parentPhone: "081220114411",
  },
  {
    nis: "25261012",
    name: "Zidan Ramadhan",
    gender: "L",
    className: "X-B",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("ZR"),
    faceUpdatedAt: getTodayISO(-7),
    parentPhone: "081220114412",
  },
  {
    nis: "24252001",
    name: "Hilmi Abdurrahman",
    gender: "L",
    className: "XI-IPA",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("HA"),
    faceUpdatedAt: getTodayISO(-20),
    parentPhone: "081321556601",
  },
  {
    nis: "24252002",
    name: "Khadijah Azzahra",
    gender: "P",
    className: "XI-IPA",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("KA"),
    faceUpdatedAt: getTodayISO(-20),
    parentPhone: "081321556602",
  },
  {
    nis: "24252003",
    name: "Luthfi Hakim",
    gender: "L",
    className: "XI-IPA",
    active: true,
    faceStatus: "incomplete",
    faceSamples: {
      front: makeFaceSamplePlaceholder("Pose Depan", "LH", "#173528"),
      left: makeFaceSamplePlaceholder("Serong Kiri", "LH", "#1D4433"),
      right: null,
    },
    faceUpdatedAt: getTodayISO(-5),
    parentPhone: "081321556603",
  },
  {
    nis: "23243001",
    name: "Naufal Dzaky",
    gender: "L",
    className: "XII-IPS",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("ND"),
    faceUpdatedAt: getTodayISO(-25),
    parentPhone: "085722998801",
  },
  {
    nis: "23243002",
    name: "Rahma Maulida",
    gender: "P",
    className: "XII-IPS",
    active: true,
    faceStatus: "registered",
    faceSamples: buildRegisteredSamples("RM"),
    faceUpdatedAt: getTodayISO(-25),
    parentPhone: "085722998802",
  },
  {
    nis: "23243003",
    name: "Yusuf Mansur Hidayat",
    gender: "L",
    className: "XII-IPS",
    active: true,
    faceStatus: "unregistered",
    faceSamples: { front: null, left: null, right: null },
    faceUpdatedAt: null,
    parentPhone: "085722998803",
  },
];

function makeRecord(id, student, date, time, method, statusOverride = null, note = "", confidence = 0.96) {
  const status =
    statusOverride ||
    computeAttendanceStatus(time, initialSettings.jamMasuk, initialSettings.toleransiMenit);
  return {
    id,
    nis: student.nis,
    name: student.name,
    className: student.className,
    date,
    time,
    method,
    status,
    note,
    confidence: method === "Face Recognition" ? confidence : null,
  };
}

export function buildInitialAttendanceRecords() {
  const today = getTodayISO(0);
  const d1 = getTodayISO(-1);
  const d2 = getTodayISO(-2);
  const d3 = getTodayISO(-3);
  const d4 = getTodayISO(-4);

  const byNis = Object.fromEntries(initialStudents.map((s) => [s.nis, s]));

  return [
    // Hari ini (mix Tepat Waktu, Terlambat, Izin, Sakit; beberapa belum presensi)
    makeRecord("att-t-01", byNis["25261001"], today, "06:42:18", "Face Recognition", null, "", 0.97),
    makeRecord("att-t-02", byNis["25261002"], today, "06:44:32", "Face Recognition", null, "", 0.96),
    makeRecord("att-t-03", byNis["25261003"], today, "06:47:05", "Face Recognition", null, "", 0.95),
    makeRecord("att-t-04", byNis["25261004"], today, "06:51:41", "Face Recognition", null, "", 0.94),
    makeRecord("att-t-05", byNis["25261005"], today, "06:55:12", "Face Recognition", null, "", 0.98),
    makeRecord("att-t-06", byNis["25261006"], today, "07:09:26", "Face Recognition", null, "Macet di Jl. Raya Kopo", 0.93),
    makeRecord("att-t-07", byNis["25261007"], today, "06:58:09", "Face Recognition", null, "", 0.96),
    makeRecord("att-t-08", byNis["25261010"], today, "06:49:14", "Face Recognition", null, "", 0.95),
    makeRecord("att-t-09", byNis["25261012"], today, "07:14:03", "Face Recognition", null, "", 0.92),
    makeRecord("att-t-10", byNis["24252001"], today, "06:50:22", "Face Recognition", null, "", 0.97),
    makeRecord("att-t-11", byNis["24252002"], today, "06:53:40", "Face Recognition", null, "", 0.96),
    makeRecord("att-t-12", byNis["23243001"], today, "07:11:19", "Face Recognition", null, "", 0.94),
    makeRecord("att-t-13", byNis["23243002"], today, "06:46:50", "Face Recognition", null, "", 0.98),
    makeRecord("att-t-14", byNis["25261008"], today, "07:30:00", "Input Manual (Admin)", "Sakit", "Surat dokter dari orang tua"),

    // Kemarin (d-1)
    makeRecord("att-1-01", byNis["25261001"], d1, "06:45:10", "Face Recognition", null, "", 0.97),
    makeRecord("att-1-02", byNis["25261002"], d1, "06:48:21", "Face Recognition", null, "", 0.96),
    makeRecord("att-1-03", byNis["25261003"], d1, "06:52:09", "Face Recognition", null, "", 0.95),
    makeRecord("att-1-04", byNis["25261004"], d1, "06:59:11", "Face Recognition", null, "", 0.94),
    makeRecord("att-1-05", byNis["25261005"], d1, "06:50:00", "Face Recognition", null, "", 0.97),
    makeRecord("att-1-06", byNis["25261006"], d1, "07:12:30", "Face Recognition", null, "", 0.92),
    makeRecord("att-1-07", byNis["25261007"], d1, "06:56:44", "Face Recognition", null, "", 0.95),
    makeRecord("att-1-08", byNis["25261008"], d1, "06:58:19", "Face Recognition", null, "", 0.93),
    makeRecord("att-1-09", byNis["25261009"], d1, "08:00:00", "Input Manual (Admin)", "Alpa", "Tanpa keterangan"),
    makeRecord("att-1-10", byNis["25261010"], d1, "06:47:15", "Face Recognition", null, "", 0.96),
    makeRecord("att-1-11", byNis["25261011"], d1, "07:45:00", "Input Manual (Admin)", "Izin", "Keperluan keluarga"),
    makeRecord("att-1-12", byNis["25261012"], d1, "07:16:40", "Face Recognition", null, "", 0.91),
    makeRecord("att-1-13", byNis["24252001"], d1, "06:44:05", "Face Recognition", null, "", 0.98),
    makeRecord("att-1-14", byNis["24252002"], d1, "06:49:33", "Face Recognition", null, "", 0.96),
    makeRecord("att-1-15", byNis["24252003"], d1, "07:18:10", "Face Recognition", null, "", 0.92),
    makeRecord("att-1-16", byNis["23243001"], d1, "06:55:27", "Face Recognition", null, "", 0.95),
    makeRecord("att-1-17", byNis["23243002"], d1, "06:42:18", "Face Recognition", null, "", 0.97),
    makeRecord("att-1-18", byNis["23243003"], d1, "08:05:00", "Input Manual (Admin)", "Alpa", "Belum hadir di kelas"),

    // d-2
    makeRecord("att-2-01", byNis["25261001"], d2, "06:40:12", "Face Recognition", null, "", 0.97),
    makeRecord("att-2-02", byNis["25261002"], d2, "06:46:08", "Face Recognition", null, "", 0.96),
    makeRecord("att-2-03", byNis["25261003"], d2, "06:54:55", "Face Recognition", null, "", 0.95),
    makeRecord("att-2-04", byNis["25261004"], d2, "06:57:02", "Face Recognition", null, "", 0.94),
    makeRecord("att-2-05", byNis["25261005"], d2, "06:52:41", "Face Recognition", null, "", 0.97),
    makeRecord("att-2-06", byNis["25261006"], d2, "07:15:18", "Face Recognition", null, "", 0.93),
    makeRecord("att-2-07", byNis["25261007"], d2, "06:51:09", "Face Recognition", null, "", 0.96),
    makeRecord("att-2-08", byNis["25261009"], d2, "08:00:00", "Input Manual (Admin)", "Alpa", "Tidak hadir tanpa surat"),
    makeRecord("att-2-09", byNis["25261010"], d2, "06:49:10", "Face Recognition", null, "", 0.95),
    makeRecord("att-2-10", byNis["25261012"], d2, "07:08:45", "Face Recognition", null, "", 0.93),
    makeRecord("att-2-11", byNis["24252001"], d2, "06:47:20", "Face Recognition", null, "", 0.97),
    makeRecord("att-2-12", byNis["24252002"], d2, "06:51:15", "Face Recognition", null, "", 0.96),
    makeRecord("att-2-13", byNis["24252003"], d2, "07:20:05", "Face Recognition", null, "", 0.91),
    makeRecord("att-2-14", byNis["23243001"], d2, "06:56:00", "Face Recognition", null, "", 0.95),
    makeRecord("att-2-15", byNis["23243002"], d2, "06:44:22", "Face Recognition", null, "", 0.98),

    // d-3
    makeRecord("att-3-01", byNis["25261001"], d3, "06:44:00", "Face Recognition", null, "", 0.96),
    makeRecord("att-3-02", byNis["25261002"], d3, "06:49:10", "Face Recognition", null, "", 0.97),
    makeRecord("att-3-03", byNis["25261003"], d3, "06:53:20", "Face Recognition", null, "", 0.95),
    makeRecord("att-3-04", byNis["25261005"], d3, "06:48:11", "Face Recognition", null, "", 0.97),
    makeRecord("att-3-05", byNis["25261006"], d3, "07:11:04", "Face Recognition", null, "", 0.92),
    makeRecord("att-3-06", byNis["25261007"], d3, "06:54:00", "Face Recognition", null, "", 0.96),
    makeRecord("att-3-07", byNis["25261010"], d3, "06:46:35", "Face Recognition", null, "", 0.95),
    makeRecord("att-3-08", byNis["25261012"], d3, "06:59:42", "Face Recognition", null, "", 0.94),
    makeRecord("att-3-09", byNis["24252001"], d3, "06:45:19", "Face Recognition", null, "", 0.97),
    makeRecord("att-3-10", byNis["24252002"], d3, "06:52:48", "Face Recognition", null, "", 0.96),
    makeRecord("att-3-11", byNis["23243001"], d3, "07:13:30", "Face Recognition", null, "", 0.93),
    makeRecord("att-3-12", byNis["23243002"], d3, "06:45:12", "Face Recognition", null, "", 0.98),
    makeRecord("att-3-13", byNis["23243003"], d3, "08:10:00", "Input Manual (Admin)", "Alpa", "Tidak hadir"),

    // d-4
    makeRecord("att-4-01", byNis["25261001"], d4, "06:43:15", "Face Recognition", null, "", 0.97),
    makeRecord("att-4-02", byNis["25261002"], d4, "06:47:29", "Face Recognition", null, "", 0.96),
    makeRecord("att-4-03", byNis["25261003"], d4, "06:55:10", "Face Recognition", null, "", 0.95),
    makeRecord("att-4-04", byNis["25261004"], d4, "06:58:24", "Face Recognition", null, "", 0.94),
    makeRecord("att-4-05", byNis["25261005"], d4, "06:49:50", "Face Recognition", null, "", 0.98),
    makeRecord("att-4-06", byNis["25261006"], d4, "06:58:14", "Face Recognition", null, "", 0.94),
    makeRecord("att-4-07", byNis["25261007"], d4, "06:56:02", "Face Recognition", null, "", 0.95),
    makeRecord("att-4-08", byNis["25261010"], d4, "06:50:17", "Face Recognition", null, "", 0.96),
    makeRecord("att-4-09", byNis["24252001"], d4, "06:48:00", "Face Recognition", null, "", 0.97),
    makeRecord("att-4-10", byNis["24252002"], d4, "06:53:09", "Face Recognition", null, "", 0.96),
    makeRecord("att-4-11", byNis["23243001"], d4, "06:57:40", "Face Recognition", null, "", 0.95),
    makeRecord("att-4-12", byNis["23243002"], d4, "06:43:05", "Face Recognition", null, "", 0.98),
  ];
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
    id: "usr-2",
    username: "operator",
    nip: "199508102022011004",
    name: "Rafi Syahrulfallah",
    role: "Operator TU",
    position: "Operator Presensi & Data Siswa",
    department: "Operasional",
    assignedClasses: ["*"],
    clearanceLevel: 2,
    mfaEnabled: false,
    email: "operator.tu@masirnamiskin.sch.id",
    active: true,
    passwordHash: "operator123",
  },
  {
    id: "usr-3",
    username: "guru",
    nip: "198702152014021002",
    name: "Ust. Hendra Wijaya, S.Si.",
    role: "Guru",
    position: "Wali Kelas XI-IPA",
    department: "Akademik",
    assignedClasses: ["XI-IPA"],
    clearanceLevel: 1,
    mfaEnabled: false,
    email: "hendra.wijaya@masirnamiskin.sch.id",
    active: true,
    passwordHash: "guru123",
  },
];

export const initialAuditLogs = [
  {
    id: "log-1",
    timestamp: `${getTodayISO(0)} 07:31:10`,
    actor: "Dewi Nurhayati, S.Pd.",
    role: "Admin",
    action: "Koreksi Presensi Manual",
    detail: "Mengubah status Nurul Aulia (25261008) menjadi Sakit (Surat dokter dari orang tua).",
  },
  {
    id: "log-2",
    timestamp: `${getTodayISO(-1)} 09:15:42`,
    actor: "Rafi Syahrulfallah",
    role: "Operator TU",
    action: "Registrasi Dataset Wajah",
    detail: "Menyimpan 3 pose wajah (depan, kiri, kanan) untuk Ahmad Fauzan (25261001).",
  },
  {
    id: "log-3",
    timestamp: `${getTodayISO(-2)} 08:02:05`,
    actor: "Dewi Nurhayati, S.Pd.",
    role: "Admin",
    action: "Pembaruan Pengaturan",
    detail: "Menetapkan jam masuk resmi 07:00 WIB dengan toleransi keterlambatan 5 menit.",
  },
];
