// Data dummy — nantinya diganti dengan fetch ke FastAPI backend.

export const school = {
  name: "MA Sirnamiskin",
  tagline: "SISTEM PRESENSI SEKOLAH",
  footerNote: "Presensi yang tertib, belajar lebih baik.",
  year: 2026,
};

export const currentUser = {
  name: "Dewi Nurhayati",
  role: "Wali kelas",
  initials: "DN",
};

export const currentClass = {
  name: "X IPA 1",
  academicYear: "2026/2027",
  session: "Sesi pagi",
};

export const todayLabel = "Kamis, 15 Oktober 2026";

// NOTE: jamMasuk dipakai untuk menentukan status "Tepat waktu" vs "Terlambat".
export const jamMasukKelas = "07:00";

export const students = [
  {
    nis: "25261001",
    name: "Ahmad Fauzan",
    gender: "L",
    attended: true,
    time: "06:42:18",
    method: "Scan QR",
  },
  {
    nis: "25261002",
    name: "Aisyah Putri Ramadhani",
    gender: "P",
    attended: true,
    time: "06:44:32",
    method: "Scan QR",
  },
  {
    nis: "25261003",
    name: "Daffa Alfarizi",
    gender: "L",
    attended: true,
    time: "06:47:05",
    method: "Scan QR",
  },
  {
    nis: "25261004",
    name: "Fajar Maulana",
    gender: "L",
    attended: true,
    time: "06:49:41",
    method: "Scan QR",
  },
  {
    nis: "25261005",
    name: "Fatimah Zahra",
    gender: "P",
    attended: true,
    time: "06:51:12",
    method: "Scan QR",
  },
  {
    nis: "25261006",
    name: "Muhammad Rizky",
    gender: "L",
    attended: true,
    time: "06:53:26",
    method: "Scan QR",
  },
  {
    nis: "25261007",
    name: "Nabila Khairunnisa",
    gender: "P",
    attended: true,
    time: "06:55:09",
    method: "Scan QR",
  },
  {
    nis: "25261008",
    name: "Nurul Aulia",
    gender: "P",
    attended: true,
    time: "06:58:14",
    method: "Scan QR",
  },
  {
    nis: "25261009",
    name: "Rafi Pratama",
    gender: "L",
    attended: false,
    time: null,
    method: null,
  },
  {
    nis: "25261010",
    name: "Salma Salsabila",
    gender: "P",
    attended: false,
    time: null,
    method: null,
  },
  {
    nis: "25261011",
    name: "Siti Nurhaliza",
    gender: "P",
    attended: false,
    time: null,
    method: null,
  },
  {
    nis: "25261012",
    name: "Zidan Ramadhan",
    gender: "L",
    attended: false,
    time: null,
    method: null,
  },
];

export function getInitials(fullName) {
  return fullName
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function getAttendanceSummary(list = students) {
  const total = list.length;
  const attended = list.filter((s) => s.attended).length;
  const pending = total - attended;
  const rate = total === 0 ? 0 : Math.round((attended / total) * 1000) / 10;
  return { total, attended, pending, rate };
}

export function getAttendanceHistory(list = students) {
  return list
    .filter((s) => s.attended)
    .map((s) => ({ ...s, date: "15 Okt 2026", class: currentClass.name, status: "Hadir · Tepat waktu" }))
    .sort((a, b) => (a.time < b.time ? 1 : -1));
}
