import {
  initialStudents,
  initialClasses,
  initialSettings,
  initialHolidays,
  initialUsers,
  initialAuditLogs,
  buildInitialAttendanceRecords,
} from "../data/dummyData";
import {
  getTodayISO,
  getCurrentTimeWIB,
  computeAttendanceStatus,
  getAttendanceSummary,
} from "../utils/attendanceUtils";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const STORAGE_PREFIX = "sikece_admin_v1_";
const TOKEN_KEY = `${STORAGE_PREFIX}token`;
const USER_KEY = `${STORAGE_PREFIX}current_user`;

let unauthorizedHandler = null;

export function registerUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// ============================================================================
// Penyimpanan Lokal (Fallback Simulasi Penuh ketika FastAPI belum aktif)
// ============================================================================
function readStore(key, fallbackFactory) {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage parse error
  }
  const initial = typeof fallbackFactory === "function" ? fallbackFactory() : fallbackFactory;
  writeStore(key, initial);
  return initial;
}

function writeStore(key, value) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // ignore quota error
  }
}

function delay(ms = 120) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function appendAudit(action, detail) {
  const logs = readStore("audit_logs", initialAuditLogs);
  const currentUser = getStoredUser();
  const entry = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: `${getTodayISO(0)} ${getCurrentTimeWIB()}`,
    actor: currentUser?.name || "Sistem",
    role: currentUser?.role || "Admin",
    action,
    detail,
  };
  writeStore("audit_logs", [entry, ...logs].slice(0, 200));
  return entry;
}

function computeFaceStatus(samples = {}) {
  const count = [samples.front, samples.left, samples.right].filter(Boolean).length;
  if (count >= 3) return "registered";
  if (count > 0) return "incomplete";
  return "unregistered";
}

// ============================================================================
// HTTP Helper untuk Kesiapan Integrasi Backend FastAPI
// ============================================================================
async function requestWithFallback(endpoint, options = {}, mockFn) {
  if (API_BASE_URL) {
    try {
      const token = getStoredToken();
      const isFormData = options.body instanceof FormData;
      const headers = {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      };

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.status === 401) {
        clearStoredSession();
        if (typeof unauthorizedHandler === "function") {
          unauthorizedHandler("Sesi login Anda telah berakhir. Silakan masuk kembali.");
        }
        throw new Error("Sesi tidak valid (401 Unauthorized).");
      }

      if (response.ok) {
        const contentType = response.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          return await response.json();
        }
        return await response.text();
      }

      // Jika backend merespons error validasi/bisnis (4xx selain 404/network), lempar pesan error
      if (response.status >= 400 && response.status < 500 && response.status !== 404) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.detail || errBody.message || `Permintaan ditolak (${response.status})`);
      }
    } catch (err) {
      if (err.message && (err.message.includes("401") || err.message.includes("Permintaan ditolak"))) {
        throw err;
      }
      // Fallback mulus ke mode simulasi lokal bila FastAPI belum berjalan
    }
  }

  await delay();
  return mockFn();
}

// ============================================================================
// 1. Autentikasi: POST /auth/login, GET /auth/me, PUT /auth/password
// ============================================================================
export const authApi = {
  async login({ identifier, password }) {
    return requestWithFallback(
      "/auth/login",
      {
        method: "POST",
        body: JSON.stringify({ username: identifier, password }),
      },
      () => {
        const users = readStore("users", initialUsers);
        const key = (identifier || "").trim().toLowerCase();
        const found = users.find(
          (u) =>
            u.username.toLowerCase() === key ||
            (u.nip && u.nip.toLowerCase() === key) ||
            (u.email && u.email.toLowerCase() === key)
        );
        if (!found) {
          throw new Error("Username atau NIP tidak ditemukan.");
        }
        if (!found.active) {
          throw new Error("Akun ini sedang dinonaktifkan. Hubungi Admin TU.");
        }
        if (found.passwordHash !== password) {
          throw new Error("Kata sandi yang Anda masukkan salah.");
        }
        const { passwordHash, ...safeUser } = found;
        const token = `sikece-mock-jwt.${btoa(safeUser.username)}.${Date.now()}`;
        setStoredSession(token, safeUser);
        appendAudit("Login Admin", `${safeUser.name} (${safeUser.role}) masuk ke dashboard SIKECE.`);
        return { token, user: safeUser };
      }
    );
  },

  async getMe() {
    return requestWithFallback(
      "/auth/me",
      { method: "GET" },
      () => {
        const token = getStoredToken();
        const stored = getStoredUser();
        if (!token || !stored) {
          throw new Error("Belum terautentikasi.");
        }
        const users = readStore("users", initialUsers);
        const latest = users.find((u) => u.id === stored.id);
        if (!latest || !latest.active) {
          clearStoredSession();
          throw new Error("Sesi tidak aktif.");
        }
        const { passwordHash, ...safeUser } = latest;
        setStoredSession(token, safeUser);
        return safeUser;
      }
    );
  },

  async updateProfile(payload) {
    return requestWithFallback(
      "/auth/me",
      { method: "PUT", body: JSON.stringify(payload) },
      () => {
        const current = getStoredUser();
        if (!current) throw new Error("Sesi login tidak ditemukan.");
        const users = readStore("users", initialUsers);
        const updatedUsers = users.map((u) =>
          u.id === current.id
            ? {
                ...u,
                name: payload.name ?? u.name,
                email: payload.email ?? u.email,
                position: payload.position ?? u.position,
                nip: payload.nip ?? u.nip,
              }
            : u
        );
        writeStore("users", updatedUsers);
        const updatedUser = updatedUsers.find((u) => u.id === current.id);
        const { passwordHash, ...safeUser } = updatedUser;
        setStoredSession(getStoredToken(), safeUser);
        appendAudit("Pembaruan Profil", `${safeUser.name} memperbarui informasi profil akun.`);
        return safeUser;
      }
    );
  },

  async changePassword({ currentPassword, newPassword }) {
    return requestWithFallback(
      "/auth/password",
      {
        method: "PUT",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      },
      () => {
        const current = getStoredUser();
        if (!current) throw new Error("Sesi login tidak ditemukan.");
        const users = readStore("users", initialUsers);
        const target = users.find((u) => u.id === current.id);
        if (!target) throw new Error("Akun tidak ditemukan.");
        if (target.passwordHash !== currentPassword) {
          throw new Error("Kata sandi saat ini tidak sesuai.");
        }
        const updatedUsers = users.map((u) =>
          u.id === current.id ? { ...u, passwordHash: newPassword } : u
        );
        writeStore("users", updatedUsers);
        appendAudit("Ubah Kata Sandi", `${target.name} berhasil mengubah kata sandi akun.`);
        return { success: true };
      }
    );
  },
};

// ============================================================================
// 2. Presensi & Kamera: recognize, today, history, manual, recap
// ============================================================================
export const attendanceApi = {
  async getToday(params = {}) {
    const query = params.className ? `?class=${encodeURIComponent(params.className)}` : "";
    return requestWithFallback(`/attendance/today${query}`, { method: "GET" }, () => {
      const today = getTodayISO(0);
      const students = readStore("students", initialStudents);
      const allRecords = readStore("attendance", buildInitialAttendanceRecords);
      const settings = readStore("settings", initialSettings);

      const filteredStudents =
        params.className && params.className !== "Semua Kelas"
          ? students.filter((s) => s.className === params.className)
          : students;

      const allowedNis = new Set(filteredStudents.map((s) => s.nis));
      const todayRecords = allRecords
        .filter((r) => r.date === today && allowedNis.has(r.nis))
        .sort((a, b) => (a.time < b.time ? 1 : -1));

      const summary = getAttendanceSummary(filteredStudents, todayRecords);
      const recordedNis = new Set(todayRecords.map((r) => r.nis));
      const waitingStudents = filteredStudents.filter(
        (s) => s.active !== false && !recordedNis.has(s.nis)
      );

      return {
        date: today,
        settings,
        summary,
        records: todayRecords,
        waitingStudents,
      };
    });
  },

  async recognizeFace(formData, { simulatedNis = null } = {}) {
    return requestWithFallback(
      "/attendance/recognize",
      { method: "POST", body: formData },
      () => {
        const today = getTodayISO(0);
        const students = readStore("students", initialStudents);
        const allRecords = readStore("attendance", buildInitialAttendanceRecords);
        const settings = readStore("settings", initialSettings);

        const todayNis = new Set(
          allRecords.filter((r) => r.date === today).map((r) => r.nis)
        );

        let matched = null;
        if (simulatedNis) {
          matched = students.find((s) => s.nis === simulatedNis);
        } else {
          // Prioritaskan murid aktif yang wajahnya terdaftar dan belum presensi hari ini
          const candidates = students.filter(
            (s) => s.active !== false && s.faceStatus === "registered" && !todayNis.has(s.nis)
          );
          if (candidates.length > 0) {
            matched = candidates[0];
          } else {
            // Fallback ke murid aktif lainnya yang belum presensi hari ini
            const fallbackWaiting = students.filter(
              (s) => s.active !== false && !todayNis.has(s.nis)
            );
            matched = fallbackWaiting[0] || students.find((s) => s.faceStatus === "registered");
          }
        }

        if (!matched) {
          throw new Error("Wajah tidak dikenali di basis data murid.");
        }

        const existingToday = allRecords.find(
          (r) => r.date === today && r.nis === matched.nis
        );
        if (existingToday) {
          return {
            duplicate: true,
            record: existingToday,
            student: matched,
            confidence: existingToday.confidence || 0.95,
          };
        }

        const scanTime = getCurrentTimeWIB();
        const status = computeAttendanceStatus(
          scanTime,
          settings.jamMasuk,
          settings.toleransiMenit
        );
        const confidence = Number((0.93 + Math.random() * 0.05).toFixed(2));
        const newRecord = {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          nis: matched.nis,
          name: matched.name,
          className: matched.className,
          date: today,
          time: scanTime,
          method: "Face Recognition",
          status,
          note: "",
          confidence,
        };

        writeStore("attendance", [newRecord, ...allRecords]);
        return {
          duplicate: false,
          record: newRecord,
          student: matched,
          confidence,
        };
      }
    );
  },

  async recordManual({ nis, date, time, status, note = "" }) {
    return requestWithFallback(
      "/attendance/manual",
      {
        method: "POST",
        body: JSON.stringify({ nis, date, time, status, note }),
      },
      () => {
        const students = readStore("students", initialStudents);
        const student = students.find((s) => s.nis === nis);
        if (!student) throw new Error("Data murid tidak ditemukan.");

        const allRecords = readStore("attendance", buildInitialAttendanceRecords);
        const settings = readStore("settings", initialSettings);
        const targetDate = date || getTodayISO(0);
        const targetTime = time || getCurrentTimeWIB();
        const computedStatus =
          status ||
          computeAttendanceStatus(targetTime, settings.jamMasuk, settings.toleransiMenit);

        const existingIdx = allRecords.findIndex(
          (r) => r.nis === nis && r.date === targetDate
        );

        const record = {
          id:
            existingIdx >= 0
              ? allRecords[existingIdx].id
              : `att-man-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          nis: student.nis,
          name: student.name,
          className: student.className,
          date: targetDate,
          time: targetTime,
          method: "Input Manual (Admin)",
          status: computedStatus,
          note: note.trim(),
          confidence: null,
        };

        let nextRecords;
        if (existingIdx >= 0) {
          nextRecords = [...allRecords];
          nextRecords[existingIdx] = record;
        } else {
          nextRecords = [record, ...allRecords];
        }

        writeStore("attendance", nextRecords);
        appendAudit(
          "Koreksi Presensi Manual",
          `Mencatat/mengubah presensi ${student.name} (${student.nis}) pada ${targetDate} menjadi ${computedStatus}${
            note ? ` (${note})` : ""
          }.`
        );
        return record;
      }
    );
  },

  async getHistory(params = {}) {
    return requestWithFallback("/attendance/history", { method: "GET" }, () => {
      const allRecords = readStore("attendance", buildInitialAttendanceRecords);
      let list = [...allRecords];

      if (params.startDate) {
        list = list.filter((r) => r.date >= params.startDate);
      }
      if (params.endDate) {
        list = list.filter((r) => r.date <= params.endDate);
      }
      if (params.className && params.className !== "Semua Kelas") {
        list = list.filter((r) => r.className === params.className);
      }
      if (params.status && params.status !== "Semua Status") {
        list = list.filter((r) => r.status === params.status);
      }
      if (params.nis) {
        list = list.filter((r) => r.nis === params.nis);
      }
      if (params.query) {
        const q = params.query.trim().toLowerCase();
        list = list.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.nis.toLowerCase().includes(q) ||
            (r.note && r.note.toLowerCase().includes(q))
        );
      }

      list.sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return a.time < b.time ? 1 : -1;
      });

      return list;
    });
  },

  async getRecap({ className = "Semua Kelas", period = "bulan", month = "" } = {}) {
    return requestWithFallback("/attendance/recap", { method: "GET" }, () => {
      const students = readStore("students", initialStudents);
      const allRecords = readStore("attendance", buildInitialAttendanceRecords);

      const scopedStudents =
        className && className !== "Semua Kelas"
          ? students.filter((s) => s.className === className)
          : students;

      let scopedRecords = allRecords;
      if (period === "bulan" && month) {
        scopedRecords = allRecords.filter((r) => r.date.startsWith(month));
      }

      const uniqueDates = Array.from(new Set(scopedRecords.map((r) => r.date)));
      const effectiveDays = Math.max(uniqueDates.length, 1);

      const rows = scopedStudents.map((student) => {
        const studentRecs = scopedRecords.filter((r) => r.nis === student.nis);
        const onTime = studentRecs.filter((r) => r.status === "Tepat Waktu").length;
        const late = studentRecs.filter((r) => r.status === "Terlambat").length;
        const sakit = studentRecs.filter((r) => r.status === "Sakit").length;
        const izin = studentRecs.filter((r) => r.status === "Izin").length;
        const alpa = studentRecs.filter((r) => r.status === "Alpa").length;
        const hadir = onTime + late;
        const totalRecorded = Math.max(hadir + sakit + izin + alpa, effectiveDays);
        const percentage =
          totalRecorded === 0 ? 0 : Math.round((hadir / totalRecorded) * 1000) / 10;

        return {
          nis: student.nis,
          name: student.name,
          className: student.className,
          gender: student.gender,
          onTime,
          late,
          sakit,
          izin,
          alpa,
          hadir,
          effectiveDays,
          percentage,
        };
      });

      // Pantauan kedisiplinan: siswa dengan keterlambatan >= 2 atau alpa >= 1
      const disciplinaryWatch = rows
        .filter((r) => r.late >= 2 || r.alpa >= 1)
        .sort((a, b) => b.alpa * 3 + b.late - (a.alpa * 3 + a.late));

      return {
        effectiveDays,
        dates: uniqueDates.sort(),
        rows,
        disciplinaryWatch,
      };
    });
  },

  async getDashboardOverview() {
    return requestWithFallback("/attendance/today", { method: "GET" }, () => {
      const today = getTodayISO(0);
      const students = readStore("students", initialStudents);
      const allRecords = readStore("attendance", buildInitialAttendanceRecords);
      const settings = readStore("settings", initialSettings);
      const classes = readStore("classes", initialClasses);

      const todayRecords = allRecords
        .filter((r) => r.date === today)
        .sort((a, b) => (a.time < b.time ? 1 : -1));
      const summary = getAttendanceSummary(students, todayRecords);
      const recordedNis = new Set(todayRecords.map((r) => r.nis));
      const waitingStudents = students.filter(
        (s) => s.active !== false && !recordedNis.has(s.nis)
      );

      // Tren 5 hari terakhir
      const totalActive = students.filter((s) => s.active !== false).length || 1;
      const weeklyTrend = [-4, -3, -2, -1, 0].map((offset) => {
        const d = getTodayISO(offset);
        const dayRecs = allRecords.filter((r) => r.date === d);
        const onTime = dayRecs.filter((r) => r.status === "Tepat Waktu").length;
        const late = dayRecs.filter((r) => r.status === "Terlambat").length;
        const present = onTime + late;
        const rate = Math.round((present / totalActive) * 100);
        return { date: d, onTime, late, present, total: totalActive, rate };
      });

      const unregisteredFaceCount = students.filter(
        (s) => s.faceStatus !== "registered"
      ).length;

      return {
        date: today,
        settings,
        summary,
        classes,
        todayRecords,
        waitingStudents,
        weeklyTrend,
        unregisteredFaceCount,
      };
    });
  },
};

// ============================================================================
// 3. Data Master Murid & Kelas
// ============================================================================
export const studentsApi = {
  async getAll() {
    return requestWithFallback("/students", { method: "GET" }, () => {
      return readStore("students", initialStudents);
    });
  },

  async getByNis(nis) {
    return requestWithFallback(`/students/${encodeURIComponent(nis)}`, { method: "GET" }, () => {
      const students = readStore("students", initialStudents);
      const found = students.find((s) => s.nis === nis);
      if (!found) throw new Error(`Murid dengan NIS ${nis} tidak ditemukan.`);
      return found;
    });
  },

  async create(payload) {
    return requestWithFallback(
      "/students",
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const students = readStore("students", initialStudents);
        const cleanNis = (payload.nis || "").trim();
        if (!cleanNis) throw new Error("NIS wajib diisi.");
        if (students.some((s) => s.nis === cleanNis)) {
          throw new Error(`NIS ${cleanNis} sudah terdaftar.`);
        }
        const newStudent = {
          nis: cleanNis,
          name: (payload.name || "").trim(),
          gender: payload.gender || "L",
          className: payload.className || "X-A",
          active: payload.active !== false,
          faceStatus: "unregistered",
          faceSamples: { front: null, left: null, right: null },
          faceUpdatedAt: null,
          parentPhone: (payload.parentPhone || "").trim(),
        };
        writeStore("students", [newStudent, ...students]);
        appendAudit(
          "Tambah Data Murid",
          `Menambahkan murid baru ${newStudent.name} (${newStudent.nis}) ke kelas ${newStudent.className}.`
        );
        return newStudent;
      }
    );
  },

  async update(nis, payload) {
    return requestWithFallback(
      `/students/${encodeURIComponent(nis)}`,
      { method: "PUT", body: JSON.stringify(payload) },
      () => {
        const students = readStore("students", initialStudents);
        const idx = students.findIndex((s) => s.nis === nis);
        if (idx === -1) throw new Error("Data murid tidak ditemukan.");

        const updated = {
          ...students[idx],
          name: payload.name !== undefined ? payload.name.trim() : students[idx].name,
          gender: payload.gender ?? students[idx].gender,
          className: payload.className ?? students[idx].className,
          active: payload.active !== undefined ? payload.active : students[idx].active,
          parentPhone:
            payload.parentPhone !== undefined
              ? payload.parentPhone.trim()
              : students[idx].parentPhone,
        };

        const next = [...students];
        next[idx] = updated;
        writeStore("students", next);

        // Sinkronkan nama & kelas pada log presensi agar konsisten
        const records = readStore("attendance", buildInitialAttendanceRecords);
        const syncedRecords = records.map((r) =>
          r.nis === nis ? { ...r, name: updated.name, className: updated.className } : r
        );
        writeStore("attendance", syncedRecords);

        appendAudit(
          "Pembaruan Data Murid",
          `Memperbarui biodata murid ${updated.name} (${updated.nis}, kelas ${updated.className}).`
        );
        return updated;
      }
    );
  },

  async remove(nis) {
    return requestWithFallback(
      `/students/${encodeURIComponent(nis)}`,
      { method: "DELETE" },
      () => {
        const students = readStore("students", initialStudents);
        const target = students.find((s) => s.nis === nis);
        if (!target) throw new Error("Data murid tidak ditemukan.");
        writeStore(
          "students",
          students.filter((s) => s.nis !== nis)
        );
        appendAudit(
          "Hapus Data Murid",
          `Menghapus data murid ${target.name} (${target.nis}) dari kelas ${target.className}.`
        );
        return { success: true };
      }
    );
  },

  async uploadFaces(nis, faceSamples) {
    const formData = new FormData();
    formData.append("samples", JSON.stringify(faceSamples));
    return requestWithFallback(
      `/students/${encodeURIComponent(nis)}/faces`,
      { method: "POST", body: formData },
      () => {
        const students = readStore("students", initialStudents);
        const idx = students.findIndex((s) => s.nis === nis);
        if (idx === -1) throw new Error("Data murid tidak ditemukan.");

        const mergedSamples = {
          front: faceSamples.front ?? students[idx].faceSamples?.front ?? null,
          left: faceSamples.left ?? students[idx].faceSamples?.left ?? null,
          right: faceSamples.right ?? students[idx].faceSamples?.right ?? null,
        };
        const faceStatus = computeFaceStatus(mergedSamples);
        const updated = {
          ...students[idx],
          faceSamples: mergedSamples,
          faceStatus,
          faceUpdatedAt: getTodayISO(0),
        };
        const next = [...students];
        next[idx] = updated;
        writeStore("students", next);

        const poseCount = [mergedSamples.front, mergedSamples.left, mergedSamples.right].filter(
          Boolean
        ).length;
        appendAudit(
          "Registrasi Dataset Wajah",
          `Menyimpan ${poseCount}/3 sampel wajah untuk ${updated.name} (${updated.nis}).`
        );
        return updated;
      }
    );
  },

  async importBulk(validRows) {
    return requestWithFallback(
      "/students/import",
      { method: "POST", body: JSON.stringify({ students: validRows }) },
      () => {
        const students = readStore("students", initialStudents);
        const existingNis = new Set(students.map((s) => s.nis));
        const inserted = [];

        validRows.forEach((row) => {
          const nis = String(row.nis).trim();
          if (!nis || existingNis.has(nis)) return;
          existingNis.add(nis);
          inserted.push({
            nis,
            name: String(row.name).trim(),
            gender: row.gender === "P" ? "P" : "L",
            className: String(row.className).trim(),
            active: true,
            faceStatus: "unregistered",
            faceSamples: { front: null, left: null, right: null },
            faceUpdatedAt: null,
            parentPhone: String(row.parentPhone || "").trim(),
          });
        });

        writeStore("students", [...inserted, ...students]);
        appendAudit(
          "Import Murid Massal",
          `Berhasil mengimpor ${inserted.length} data murid baru dari file CSV.`
        );
        return { importedCount: inserted.length, students: inserted };
      }
    );
  },
};

export const classesApi = {
  async getAll() {
    return requestWithFallback("/classes", { method: "GET" }, () => {
      return readStore("classes", initialClasses);
    });
  },

  async create(payload) {
    return requestWithFallback(
      "/classes",
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const classes = readStore("classes", initialClasses);
        const cleanName = (payload.name || "").trim();
        if (!cleanName) throw new Error("Nama kelas wajib diisi.");
        if (classes.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
          throw new Error(`Kelas ${cleanName} sudah terdaftar.`);
        }
        const created = {
          id: `cls-${Date.now()}`,
          name: cleanName,
          grade: payload.grade || "X",
          homeroomTeacher: (payload.homeroomTeacher || "").trim(),
          academicYear: (payload.academicYear || "2026/2027").trim(),
          semester: payload.semester || "Ganjil",
        };
        writeStore("classes", [...classes, created]);
        appendAudit("Tambah Kelas", `Menambahkan rombongan belajar ${created.name} (${created.academicYear}).`);
        return created;
      }
    );
  },

  async update(id, payload) {
    return requestWithFallback(
      `/classes/${encodeURIComponent(id)}`,
      { method: "PUT", body: JSON.stringify(payload) },
      () => {
        const classes = readStore("classes", initialClasses);
        const idx = classes.findIndex((c) => c.id === id);
        if (idx === -1) throw new Error("Data kelas tidak ditemukan.");
        const oldName = classes[idx].name;
        const updated = {
          ...classes[idx],
          name: (payload.name || oldName).trim(),
          grade: payload.grade ?? classes[idx].grade,
          homeroomTeacher:
            payload.homeroomTeacher !== undefined
              ? payload.homeroomTeacher.trim()
              : classes[idx].homeroomTeacher,
          academicYear: payload.academicYear ?? classes[idx].academicYear,
          semester: payload.semester ?? classes[idx].semester,
        };
        const next = [...classes];
        next[idx] = updated;
        writeStore("classes", next);

        // Jika nama kelas berubah, perbarui referensi pada murid & presensi
        if (oldName !== updated.name) {
          const students = readStore("students", initialStudents);
          writeStore(
            "students",
            students.map((s) => (s.className === oldName ? { ...s, className: updated.name } : s))
          );
          const records = readStore("attendance", buildInitialAttendanceRecords);
          writeStore(
            "attendance",
            records.map((r) => (r.className === oldName ? { ...r, className: updated.name } : r))
          );
        }

        appendAudit("Pembaruan Kelas", `Memperbarui rombongan belajar ${updated.name}.`);
        return updated;
      }
    );
  },

  async remove(id) {
    return requestWithFallback(
      `/classes/${encodeURIComponent(id)}`,
      { method: "DELETE" },
      () => {
        const classes = readStore("classes", initialClasses);
        const target = classes.find((c) => c.id === id);
        if (!target) throw new Error("Kelas tidak ditemukan.");
        const students = readStore("students", initialStudents);
        const memberCount = students.filter((s) => s.className === target.name).length;
        if (memberCount > 0) {
          throw new Error(
            `Kelas ${target.name} masih memiliki ${memberCount} murid. Pindahkan murid terlebih dahulu sebelum menghapus.`
          );
        }
        writeStore(
          "classes",
          classes.filter((c) => c.id !== id)
        );
        appendAudit("Hapus Kelas", `Menghapus kelas ${target.name}.`);
        return { success: true };
      }
    );
  },
};

// ============================================================================
// 4. Pengaturan, Libur, Pengguna, Audit Logs, Health Check
// ============================================================================
export const settingsApi = {
  async getSettings() {
    return requestWithFallback("/settings", { method: "GET" }, () => {
      return readStore("settings", initialSettings);
    });
  },

  async updateSettings(payload) {
    return requestWithFallback(
      "/settings",
      { method: "PUT", body: JSON.stringify(payload) },
      () => {
        const current = readStore("settings", initialSettings);
        const updated = { ...current, ...payload };
        writeStore("settings", updated);
        appendAudit(
          "Pembaruan Pengaturan",
          `Memperbarui aturan presensi: jam masuk ${updated.jamMasuk} WIB, toleransi ${updated.toleransiMenit} menit, sesi pulang ${
            updated.enableCheckout ? "Aktif" : "Nonaktif"
          }.`
        );
        return updated;
      }
    );
  },

  async getHolidays() {
    return requestWithFallback("/holidays", { method: "GET" }, () => {
      const list = readStore("holidays", initialHolidays);
      return [...list].sort((a, b) => (a.date > b.date ? 1 : -1));
    });
  },

  async createHoliday(payload) {
    return requestWithFallback(
      "/holidays",
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const list = readStore("holidays", initialHolidays);
        if (!payload.date || !payload.title?.trim()) {
          throw new Error("Tanggal dan keterangan hari libur wajib diisi.");
        }
        if (list.some((h) => h.date === payload.date)) {
          throw new Error(`Tanggal ${payload.date} sudah tercatat di kalender libur.`);
        }
        const created = {
          id: `hol-${Date.now()}`,
          date: payload.date,
          title: payload.title.trim(),
          category: payload.category || "Libur Akademik",
        };
        writeStore("holidays", [...list, created]);
        appendAudit("Tambah Hari Libur", `Menambahkan hari libur "${created.title}" (${created.date}).`);
        return created;
      }
    );
  },

  async deleteHoliday(id) {
    return requestWithFallback(
      `/holidays/${encodeURIComponent(id)}`,
      { method: "DELETE" },
      () => {
        const list = readStore("holidays", initialHolidays);
        const target = list.find((h) => h.id === id);
        writeStore(
          "holidays",
          list.filter((h) => h.id !== id)
        );
        if (target) {
          appendAudit("Hapus Hari Libur", `Menghapus hari libur "${target.title}" (${target.date}).`);
        }
        return { success: true };
      }
    );
  },

  async getUsers() {
    return requestWithFallback("/users", { method: "GET" }, () => {
      return readStore("users", initialUsers).map(({ passwordHash, ...rest }) => rest);
    });
  },

  async createUser(payload) {
    return requestWithFallback(
      "/users",
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const users = readStore("users", initialUsers);
        const username = (payload.username || "").trim().toLowerCase();
        if (!username || !payload.name?.trim()) {
          throw new Error("Username dan nama lengkap wajib diisi.");
        }
        if (users.some((u) => u.username.toLowerCase() === username)) {
          throw new Error(`Username "${username}" sudah digunakan.`);
        }
        const created = {
          id: `usr-${Date.now()}`,
          username,
          nip: (payload.nip || "").trim(),
          name: payload.name.trim(),
          role: payload.role || "Operator TU",
          position: (payload.position || payload.role || "Staf Sekolah").trim(),
          email: (payload.email || "").trim(),
          active: payload.active !== false,
          passwordHash: payload.password || "sikece123",
        };
        writeStore("users", [...users, created]);
        appendAudit("Tambah Akun Pengguna", `Membuat akun ${created.name} (${created.role}).`);
        const { passwordHash, ...safeUser } = created;
        return safeUser;
      }
    );
  },

  async updateUser(id, payload) {
    return requestWithFallback(
      `/users/${encodeURIComponent(id)}`,
      { method: "PUT", body: JSON.stringify(payload) },
      () => {
        const users = readStore("users", initialUsers);
        const idx = users.findIndex((u) => u.id === id);
        if (idx === -1) throw new Error("Akun pengguna tidak ditemukan.");
        const updated = {
          ...users[idx],
          name: payload.name !== undefined ? payload.name.trim() : users[idx].name,
          nip: payload.nip !== undefined ? payload.nip.trim() : users[idx].nip,
          role: payload.role ?? users[idx].role,
          position: payload.position !== undefined ? payload.position.trim() : users[idx].position,
          email: payload.email !== undefined ? payload.email.trim() : users[idx].email,
          active: payload.active !== undefined ? payload.active : users[idx].active,
          ...(payload.password ? { passwordHash: payload.password } : {}),
        };
        const next = [...users];
        next[idx] = updated;
        writeStore("users", next);
        appendAudit(
          "Pembaruan Akun Pengguna",
          `Memperbarui akun ${updated.name} (Status: ${updated.active ? "Aktif" : "Nonaktif"}).`
        );
        const { passwordHash, ...safeUser } = updated;
        return safeUser;
      }
    );
  },

  async getAuditLogs() {
    return requestWithFallback("/audit-logs", { method: "GET" }, () => {
      return readStore("audit_logs", initialAuditLogs);
    });
  },

  async getHealth() {
    if (API_BASE_URL) {
      try {
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 2000);
        const res = await fetch(`${API_BASE_URL}/health`, { signal: controller.signal });
        clearTimeout(tid);
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          return {
            mode: "live",
            apiOnline: true,
            faceServiceOnline: data.face_service !== false,
            apiBaseUrl: API_BASE_URL,
            latencyMs: data.latency_ms || 42,
          };
        }
      } catch {
        // fall through to local simulation mode
      }
    }
    return {
      mode: "simulation",
      apiOnline: false,
      faceServiceOnline: true,
      apiBaseUrl: API_BASE_URL || "http://localhost:8000/api",
      latencyMs: 18,
    };
  },
};
