import {
  initialStudents,
  initialClasses,
  initialSettings,
  initialHolidays,
  initialUsers,
  buildInitialAttendanceRecords,
} from "../data/dummyData";
import {
  getTodayISO,
  getCurrentTimeWIB,
  computeAttendanceStatus,
  getAttendanceSummary,
} from "../utils/attendanceUtils";
import {
  decryptAESGCM,
  encryptAESGCM,
  generateRandomString,
  hashPasswordPBKDF2,
  signJWT,
  SIM_JWT_SECRET,
  verifyJWT,
  verifyPasswordPBKDF2,
} from "../security/crypto";
import { appendAuditEvent, getAuditTrail } from "../security/auditTrail";
import {
  enforceAccessOrThrow,
  filterByAbacScope,
  resolveUserAttributes,
} from "../security/accessControl";
import { isTokenRevoked, OIDC_CONFIG } from "../security/oidcProvider";
import {
  checkLoginRateLimit,
  recordLoginFailure,
  resetLoginRateLimit,
} from "../security/rateLimit";
import { isSupabaseConfigured, supabase } from "./supabaseClient";
import { DEFAULT_GEOFENCE, evaluateGeofence } from "../utils/geoUtils";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api").replace(/\/$/, "");
const STORAGE_PREFIX = "sikece_live_v2_";
const TOKEN_KEY = `${STORAGE_PREFIX}token`;
const ID_TOKEN_KEY = `${STORAGE_PREFIX}id_token`;
const AUTH_METHOD_KEY = `${STORAGE_PREFIX}auth_method`;
const USER_KEY = `${STORAGE_PREFIX}current_user`;

let unauthorizedHandler = null;

export function registerUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredIdToken() {
  return localStorage.getItem(ID_TOKEN_KEY);
}

export function getStoredAuthMethod() {
  return localStorage.getItem(AUTH_METHOD_KEY) || "local_jwt";
}

export function setStoredSession(
  token,
  user,
  { idToken = null, authMethod = "local_jwt" } = {},
) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  if (idToken) localStorage.setItem(ID_TOKEN_KEY, idToken);
  if (authMethod) localStorage.setItem(AUTH_METHOD_KEY, authMethod);
}

export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ID_TOKEN_KEY);
  localStorage.removeItem(AUTH_METHOD_KEY);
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
// Penyimpanan Lokal + Enkripsi PII (AES-256-GCM)
// ============================================================================
function readStore(key, fallbackFactory) {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage parse error
  }
  const initial =
    typeof fallbackFactory === "function" ? fallbackFactory() : fallbackFactory;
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

async function encryptStudentPII(student) {
  return {
    ...student,
    parentPhone: await encryptAESGCM(student.parentPhone || ""),
  };
}

async function decryptStudentPII(student) {
  return {
    ...student,
    parentPhone: await decryptAESGCM(student.parentPhone || ""),
  };
}

async function readDecryptedStudents() {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from("students")
        .select("*")
        .order("nis");
      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = data.map((row) => ({
          nis: row.nis,
          name: row.name,
          gender: row.gender,
          className: row.class_name,
          active: row.active !== false,
          faceStatus: row.face_status || "unregistered",
          faceSamples: { front: null, left: null, right: null },
          faceUpdatedAt: row.face_updated_at || null,
          parentPhone: row.parent_phone || "",
        }));
        const decrypted = await Promise.all(mapped.map(decryptStudentPII));
        return decrypted;
      }
    } catch {
      // fallback ke localStorage
    }
  }
  const rawList = readStore("students", initialStudents);
  return Promise.all(rawList.map(decryptStudentPII));
}

async function writeEncryptedStudents(students) {
  const encryptedList = await Promise.all(students.map(encryptStudentPII));
  writeStore("students", encryptedList);
}

async function readUsersFromStoreOrDb() {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from("users").select("*");
      if (!error && Array.isArray(data) && data.length > 0) {
        return data
          .map((row) => ({
            id: row.id,
            username: row.username,
            nip: row.nip || "",
            name: row.name,
            role: row.role,
            position: row.position || row.role,
            department: row.department,
            assignedClasses: Array.isArray(row.assigned_classes)
              ? row.assigned_classes
              : row.role === "Admin"
              ? ["*"]
              : [],
            clearanceLevel: row.clearance_level ?? 1,
            mfaEnabled: Boolean(row.mfa_enabled),
            email: row.email || "",
            active: row.active !== false,
            passwordHash: row.password_hash,
          }))
          .filter((u) => u.role === "Admin" || u.role === "Guru");
      }
    } catch {
      // fallback ke localStorage
    }
  }
  const stored = readStore("users", initialUsers);
  return stored.filter((u) => u.role === "Admin" || u.role === "Guru");
}

async function readDecryptedSettings() {
  const raw = readStore("settings", initialSettings);
  const merged = { ...initialSettings, ...DEFAULT_GEOFENCE, ...(raw || {}) };
  return {
    ...merged,
    kioskPin: await decryptAESGCM(merged.kioskPin || ""),
  };
}

async function writeEncryptedSettings(settings) {
  const encrypted = {
    ...settings,
    kioskPin: await encryptAESGCM(settings.kioskPin || ""),
  };
  writeStore("settings", encrypted);
}

function delay(ms = 120) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function appendAudit(action, detail, extra = {}) {
  return appendAuditEvent({
    action,
    detail,
    resource: extra.resource || "system",
    decision: extra.decision || "ALLOW",
    severity: extra.severity || "INFO",
    actorOverride: extra.actorOverride || null,
    metadata: extra.metadata || {},
  });
}

function computeFaceStatus(samples = {}) {
  const count = [samples.front, samples.left, samples.right].filter(
    Boolean,
  ).length;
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
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.status === 401) {
        clearStoredSession();
        if (typeof unauthorizedHandler === "function") {
          unauthorizedHandler(
            "Sesi login Anda telah berakhir. Silakan masuk kembali.",
          );
        }
        const authErr = new Error("Sesi tidak valid (401 Unauthorized).");
        authErr.isApiError = true;
        throw authErr;
      }

      if (response.ok) {
        const contentType = response.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          return await response.json();
        }
        return await response.text();
      }

      // Jika backend merespons error validasi/bisnis (4xx selain 404/network), lempar pesan error
      if (
        response.status >= 400 &&
        response.status < 500 &&
        response.status !== 404
      ) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(
          errBody.detail ||
          errBody.message ||
          `Permintaan ditolak (${response.status})`,
        );
      }
    } catch (err) {
      if (
        err.message &&
        (err.message.includes("401") ||
          err.message.includes("Permintaan ditolak"))
      ) {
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
      async () => {
        const rate = checkLoginRateLimit();
        if (rate.blocked) {
          throw new Error(rate.message);
        }

        const users = readStore("users", initialUsers);
        const key = (identifier || "").trim().toLowerCase();
        const found = users.find(
          (u) =>
            u.username.toLowerCase() === key ||
            (u.nip && u.nip.toLowerCase() === key) ||
            (u.email && u.email.toLowerCase() === key),
        );

        if (!found) {
          const fail = recordLoginFailure();
          await appendAudit(
            "Login Gagal",
            `Percobaan login dengan identifier tidak dikenal "${identifier}" (${fail.locked
              ? "Lockout 60 detik"
              : `sisa ${fail.remainingAttempts}x`
            }).`,
            {
              resource: "auth:login",
              decision: "DENY",
              severity: fail.locked ? "CRITICAL" : "WARN",
            },
          );
          throw new Error(
            fail.locked
              ? `Terlalu banyak percobaan gagal. Akun dikunci selama ${fail.remainingSec} detik.`
              : "Username atau NIP tidak ditemukan.",
          );
        }

        if (!found.active) {
          await appendAudit(
            "Login Ditolak (Akun Nonaktif)",
            `Percobaan masuk ke akun nonaktif ${found.username}.`,
            {
              resource: "auth:login",
              decision: "DENY",
              severity: "WARN",
              actorOverride: found,
            },
          );
          throw new Error("Akun ini sedang dinonaktifkan. Hubungi Admin TU.");
        }

        const isPasswordValid = await verifyPasswordPBKDF2(
          password,
          found.passwordHash,
        );
        if (!isPasswordValid) {
          const fail = recordLoginFailure();
          await appendAudit(
            "Login Gagal (Password Salah)",
            `Kata sandi salah untuk akun ${found.username} (${fail.locked
              ? "Lockout 60 detik"
              : `sisa ${fail.remainingAttempts}x`
            }).`,
            {
              resource: "auth:login",
              decision: "DENY",
              severity: fail.locked ? "CRITICAL" : "WARN",
              actorOverride: found,
            },
          );
          throw new Error(
            fail.locked
              ? `Terlalu banyak percobaan gagal. Terkunci selama ${fail.remainingSec} detik.`
              : "Kata sandi yang Anda masukkan salah.",
          );
        }

        resetLoginRateLimit();

        // Migrasi otomatis password plaintext dummy menjadi PBKDF2-SHA256
        if (!String(found.passwordHash).startsWith("pbkdf2$")) {
          const hashed = await hashPasswordPBKDF2(password);
          writeStore(
            "users",
            users.map((u) =>
              u.id === found.id ? { ...u, passwordHash: hashed } : u,
            ),
          );
        }

        const { passwordHash, ...rawSafeUser } = found;
        const safeUser = {
          ...rawSafeUser,
          ...resolveUserAttributes(rawSafeUser),
        };
        const jti = `jti-local-${generateRandomString(10)}`;
        const token = await signJWT(
          {
            iss: OIDC_CONFIG.issuer,
            sub: safeUser.id,
            aud: "sikece-api",
            jti,
            role: safeUser.role,
            department: safeUser.department,
            assigned_classes: safeUser.assignedClasses,
            clearance_level: safeUser.clearanceLevel,
            auth_method: "local_jwt",
          },
          SIM_JWT_SECRET,
          3600,
        );

        setStoredSession(token, safeUser, { authMethod: "local_jwt" });
        await appendAudit(
          "Login Dashboard (JWT HS256)",
          `${safeUser.name} (${safeUser.role}) masuk menggunakan autentikasi PBKDF2 + JWT HS256.`,
          {
            resource: "auth:login",
            decision: "ALLOW",
            severity: "INFO",
            actorOverride: safeUser,
          },
        );
        return { token, user: safeUser, authMethod: "local_jwt" };
      },
    );
  },

  async getMe() {
    return requestWithFallback("/auth/me", { method: "GET" }, async () => {
      const token = getStoredToken();
      const stored = getStoredUser();
      if (!token || !stored) {
        throw new Error("Belum terautentikasi.");
      }

      const verified = await verifyJWT(token, SIM_JWT_SECRET);
      if (!verified.valid || isTokenRevoked(verified.payload?.jti)) {
        await appendAudit(
          "Verifikasi Token Gagal",
          verified.reason || "Token dicabut (revoked) atau telah dimanipulasi.",
          {
            resource: "auth:me",
            decision: "DENY",
            severity: "CRITICAL",
            actorOverride: stored,
          },
        );
        clearStoredSession();
        throw new Error(verified.reason || "Sesi token tidak valid.");
      }

      const users = await readUsersFromStoreOrDb();
      const latest = users.find((u) => u.id === verified.payload.sub);
      if (!latest || !latest.active) {
        clearStoredSession();
        throw new Error("Sesi tidak aktif.");
      }
      const { passwordHash, ...rawSafeUser } = latest;
      const safeUser = {
        ...rawSafeUser,
        ...resolveUserAttributes(rawSafeUser),
      };
      setStoredSession(token, safeUser, {
        idToken: getStoredIdToken(),
        authMethod: getStoredAuthMethod(),
      });
      return safeUser;
    });
  },

  async updateProfile(payload) {
    return requestWithFallback(
      "/auth/me",
      { method: "PUT", body: JSON.stringify(payload) },
      async () => {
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
            : u,
        );
        writeStore("users", updatedUsers);
        const updatedUser = updatedUsers.find((u) => u.id === current.id);
        const { passwordHash, ...rawSafeUser } = updatedUser;
        const safeUser = {
          ...rawSafeUser,
          ...resolveUserAttributes(rawSafeUser),
        };
        setStoredSession(getStoredToken(), safeUser, {
          idToken: getStoredIdToken(),
          authMethod: getStoredAuthMethod(),
        });
        await appendAudit(
          "Pembaruan Profil",
          `${safeUser.name} memperbarui informasi profil akun.`,
          { resource: "auth:profile", actorOverride: safeUser },
        );
        return safeUser;
      },
    );
  },

  async changePassword({ currentPassword, newPassword }) {
    return requestWithFallback(
      "/auth/password",
      {
        method: "PUT",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      },
      async () => {
        const current = getStoredUser();
        if (!current) throw new Error("Sesi login tidak ditemukan.");
        const users = await readUsersFromStoreOrDb();
        const target = users.find((u) => u.id === current.id);
        if (!target) throw new Error("Akun tidak ditemukan.");
        if (
          !(await verifyPasswordPBKDF2(currentPassword, target.passwordHash))
        ) {
          throw new Error("Kata sandi saat ini tidak sesuai.");
        }
        const newHash = await hashPasswordPBKDF2(newPassword);
        const updatedUsers = users.map((u) =>
          u.id === current.id ? { ...u, passwordHash: newHash } : u,
        );
        writeStore("users", updatedUsers);
        if (isSupabaseConfigured()) {
          const { error: dbErr } = await supabase
            .from("users")
            .update({
              password_hash: newHash,
              updated_at: new Date().toISOString(),
            })
            .eq("id", current.id);
          if (dbErr) {
            console.error("[Supabase users sync error]", dbErr);
            throw new Error(`Gagal sinkron ke Supabase: ${dbErr.message}`);
          }
        }
        await appendAudit(
          "Ubah Kata Sandi (PBKDF2)",
          `${target.name} berhasil mengubah kata sandi akun (PBKDF2-HMAC-SHA256).`,
          { resource: "auth:password", actorOverride: target },
        );
        return { success: true };
      },
    );
  },
};

// ============================================================================
// 2. Presensi & Kamera: recognize, today, history, manual, recap
// ============================================================================
export const attendanceApi = {
  async getToday(params = {}) {
    const currentUser = getStoredUser();
    const requestedClass = params.className || "Semua Kelas";
    await enforceAccessOrThrow(
      currentUser,
      "attendance:read",
      requestedClass !== "Semua Kelas" ? { className: requestedClass } : {},
    );

    const query =
      requestedClass && requestedClass !== "Semua Kelas"
        ? `?class=${encodeURIComponent(requestedClass)}`
        : "";
    const data = await requestWithFallback(
      `/attendance/today${query}`,
      { method: "GET" },
      async () => {
        const today = getTodayISO(0);
        const students = filterByAbacScope(
          currentUser,
          await readDecryptedStudents(),
          "className",
        );
        const allRecords = readStore(
          "attendance",
          buildInitialAttendanceRecords,
        );
        const settings = await readDecryptedSettings();

        const filteredStudents =
          requestedClass !== "Semua Kelas"
            ? students.filter((s) => s.className === requestedClass)
            : students;

        const allowedNis = new Set(filteredStudents.map((s) => s.nis));
        const todayRecords = allRecords
          .filter((r) => r.date === today && allowedNis.has(r.nis))
          .sort((a, b) => (a.time < b.time ? 1 : -1));

        const summary = getAttendanceSummary(filteredStudents, todayRecords);
        const recordedNis = new Set(todayRecords.map((r) => r.nis));
        const waitingStudents = filteredStudents.filter(
          (s) => s.active !== false && !recordedNis.has(s.nis),
        );

        return {
          date: today,
          settings,
          summary,
          records: todayRecords,
          waitingStudents,
        };
      },
    );

    // Pastikan respons live FastAPI tetap tersaring sesuai ABAC assignedClasses Guru
    if (currentUser?.role === "Guru") {
      const scopedRecords = filterByAbacScope(
        currentUser,
        Array.isArray(data?.records) ? data.records : [],
        "className",
      );
      const scopedWaiting = filterByAbacScope(
        currentUser,
        Array.isArray(data?.waitingStudents) ? data.waitingStudents : [],
        "className",
      );
      const scopedStudentsMap = new Map();
      scopedWaiting.forEach((s) => scopedStudentsMap.set(s.nis, s));
      scopedRecords.forEach((r) => {
        if (!scopedStudentsMap.has(r.nis)) {
          scopedStudentsMap.set(r.nis, {
            nis: r.nis,
            className: r.className,
            active: true,
          });
        }
      });
      return {
        ...data,
        records: scopedRecords,
        waitingStudents: scopedWaiting,
        summary: getAttendanceSummary(
          Array.from(scopedStudentsMap.values()),
          scopedRecords,
        ),
      };
    }

    return data;
  },

  async recognizeFace(formData, { gpsCoords = null, className = null } = {}) {
    const currentUser = getStoredUser();

    if (currentUser?.role === "Guru") {
      if (className && className !== "Semua Kelas") {
        await enforceAccessOrThrow(currentUser, "scan:operate", { className });
      }
      const cfg = await settingsApi.getSettings().catch(() => DEFAULT_GEOFENCE);
      const enforce =
        cfg?.enforceGeofenceForGuru !== undefined
          ? Boolean(cfg.enforceGeofenceForGuru)
          : true;

      if (enforce) {
        if (!gpsCoords || gpsCoords.lat === undefined || gpsCoords.lng === undefined) {
          await enforceAccessOrThrow(
            currentUser,
            "scan:operate",
            {},
            { geofenceChecked: true, withinGeofence: false, distanceMeters: null, radiusMeters: cfg?.geofenceRadiusMeters || 400 }
          );
        }
        const geo = evaluateGeofence(gpsCoords, cfg);
        await enforceAccessOrThrow(
          currentUser,
          "scan:operate",
          {},
          {
            geofenceChecked: true,
            withinGeofence: geo.withinGeofence,
            distanceMeters: geo.distanceMeters,
            radiusMeters: geo.radiusMeters,
          }
        );
      }
      const attrs = resolveUserAttributes(currentUser);
      formData.append("role", "Guru");
      formData.append("allowedClasses", JSON.stringify(attrs?.assignedClasses || []));
      if (gpsCoords?.lat !== undefined && gpsCoords?.lng !== undefined) {
        formData.append("lat", String(gpsCoords.lat));
        formData.append("lng", String(gpsCoords.lng));
      }
    } else {
      await enforceAccessOrThrow(currentUser, "scan:operate");
      formData.append("role", currentUser?.role || "Admin");
    }

    const token = getStoredToken();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    let response;
    try {
      response = await fetch(`${API_BASE_URL}/attendance/recognize`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
        signal: controller.signal,
      });
    } catch {
      clearTimeout(timeoutId);
      throw new Error(
        `Backend AI FastAPI (${API_BASE_URL}) belum aktif. Jalankan server Python di folder sikece-backend terlebih dahulu.`
      );
    }
    clearTimeout(timeoutId);

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.detail || payload.message || `Gagal memindai wajah (${response.status}).`);
    }

    // Validasi ulang cakupan kelas siswa hasil scan untuk role Guru (defense-in-depth)
    const matchedClass = payload.record?.className || payload.student?.className;
    if (currentUser?.role === "Guru" && matchedClass) {
      await enforceAccessOrThrow(currentUser, "scan:operate", {
        className: matchedClass,
      });
    }

    await appendAudit(
      "Scan Presensi Face Recognition",
      `${payload.record?.name || "-"} (${payload.record?.nis || "-"}) terdeteksi dengan skor ${payload.confidence ?? "-"}.`,
      { resource: `attendance:${matchedClass || "-"}` }
    );
    return payload;
  },

  async recordManual({ nis, date, time, status, note = "" }) {
    const currentUser = getStoredUser();
    await enforceAccessOrThrow(currentUser, "attendance:manual");

    const allStudents = await requestWithFallback(
      "/students",
      { method: "GET" },
      readDecryptedStudents,
    );
    const targetStudent = (Array.isArray(allStudents) ? allStudents : []).find(
      (s) => s.nis === nis,
    );
    if (!targetStudent) {
      throw new Error("Data murid tidak ditemukan.");
    }
    await enforceAccessOrThrow(
      currentUser,
      "attendance:manual",
      { className: targetStudent.className },
      { overrideReason: note },
    );

    return requestWithFallback(
      "/attendance/manual",
      {
        method: "POST",
        body: JSON.stringify({ nis, date, time, status, note }),
      },
      async () => {
        const student = targetStudent;

        const allRecords = readStore(
          "attendance",
          buildInitialAttendanceRecords,
        );
        const settings = await readDecryptedSettings();
        const targetDate = date || getTodayISO(0);
        const targetTime = time || getCurrentTimeWIB();
        const computedStatus =
          status ||
          computeAttendanceStatus(
            targetTime,
            settings.jamMasuk,
            settings.toleransiMenit,
          );

        const existingIdx = allRecords.findIndex(
          (r) => r.nis === nis && r.date === targetDate,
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
        await appendAudit(
          "Koreksi Presensi Manual",
          `Mencatat/mengubah presensi ${student.name} (${student.nis}) pada ${targetDate} menjadi ${computedStatus}${note ? ` (${note})` : ""
          }.`,
          { resource: `attendance:${student.className}` },
        );
        return record;
      },
    );
  },

  async getHistory(params = {}) {
    const currentUser = getStoredUser();
    await enforceAccessOrThrow(
      currentUser,
      "attendance:read",
      params.className && params.className !== "Semua Kelas"
        ? { className: params.className }
        : {},
    );

    const qs = new URLSearchParams();
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.className && params.className !== "Semua Kelas") {
      qs.set("className", params.className);
    }
    if (params.status && params.status !== "Semua Status") {
      qs.set("status", params.status);
    }
    if (params.nis) qs.set("nis", params.nis);
    if (params.query) qs.set("query", params.query);
    const queryStr = qs.toString() ? `?${qs.toString()}` : "";

    const data = await requestWithFallback(
      `/attendance/history${queryStr}`,
      { method: "GET" },
      async () => {
        const allRecords = readStore(
          "attendance",
          buildInitialAttendanceRecords,
        );
        let list = filterByAbacScope(currentUser, [...allRecords], "className");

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
              (r.note && r.note.toLowerCase().includes(q)),
          );
        }

        list.sort((a, b) => {
          if (a.date !== b.date) return a.date < b.date ? 1 : -1;
          return a.time < b.time ? 1 : -1;
        });

        return list;
      },
    );

    return filterByAbacScope(
      currentUser,
      Array.isArray(data) ? data : [],
      "className",
    );
  },

  async getRecap({
    className = "Semua Kelas",
    period = "bulan",
    month = "",
  } = {}) {
    const currentUser = getStoredUser();
    await enforceAccessOrThrow(
      currentUser,
      "recap:read",
      className && className !== "Semua Kelas" ? { className } : {},
    );

    const qs = new URLSearchParams();
    if (className) qs.set("className", className);
    if (period) qs.set("period", period);
    if (month) qs.set("month", month);
    const queryStr = qs.toString() ? `?${qs.toString()}` : "";

    const data = await requestWithFallback(
      `/attendance/recap${queryStr}`,
      { method: "GET" },
      async () => {
        const students = filterByAbacScope(
          currentUser,
          await readDecryptedStudents(),
          "className",
        );
        const allRecords = filterByAbacScope(
          currentUser,
          readStore("attendance", buildInitialAttendanceRecords),
          "className",
        );

        const scopedStudents =
          className && className !== "Semua Kelas"
            ? students.filter((s) => s.className === className)
            : students;

        let scopedRecords = allRecords;
        if (period === "bulan" && month) {
          scopedRecords = allRecords.filter((r) => r.date.startsWith(month));
        }

        const uniqueDates = Array.from(
          new Set(scopedRecords.map((r) => r.date)),
        );
        const effectiveDays = Math.max(uniqueDates.length, 1);

        const rows = scopedStudents.map((student) => {
          const studentRecs = scopedRecords.filter(
            (r) => r.nis === student.nis,
          );
          const onTime = studentRecs.filter(
            (r) => r.status === "Tepat Waktu",
          ).length;
          const late = studentRecs.filter(
            (r) => r.status === "Terlambat",
          ).length;
          const sakit = studentRecs.filter((r) => r.status === "Sakit").length;
          const izin = studentRecs.filter((r) => r.status === "Izin").length;
          const alpa = studentRecs.filter((r) => r.status === "Alpa").length;
          const hadir = onTime + late;
          const totalRecorded = Math.max(
            hadir + sakit + izin + alpa,
            effectiveDays,
          );
          const percentage =
            totalRecorded === 0
              ? 0
              : Math.round((hadir / totalRecorded) * 1000) / 10;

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

        const disciplinaryWatch = rows
          .filter((r) => r.late >= 2 || r.alpa >= 1)
          .sort((a, b) => b.alpa * 3 + b.late - (a.alpa * 3 + a.late));

        return {
          effectiveDays,
          dates: uniqueDates.sort(),
          rows,
          disciplinaryWatch,
        };
      },
    );

    if (currentUser?.role === "Guru") {
      return {
        ...data,
        rows: filterByAbacScope(
          currentUser,
          Array.isArray(data?.rows) ? data.rows : [],
          "className",
        ),
        disciplinaryWatch: filterByAbacScope(
          currentUser,
          Array.isArray(data?.disciplinaryWatch) ? data.disciplinaryWatch : [],
          "className",
        ),
      };
    }

    return data;
  },

  async getDashboardOverview() {
    const currentUser = getStoredUser();
    await enforceAccessOrThrow(currentUser, "dashboard:view");

    const data = await requestWithFallback(
      "/attendance/overview",
      { method: "GET" },
      async () => {
        const today = getTodayISO(0);
        const students = filterByAbacScope(
          currentUser,
          await readDecryptedStudents(),
          "className",
        );
        const allRecords = filterByAbacScope(
          currentUser,
          readStore("attendance", buildInitialAttendanceRecords),
          "className",
        );
        const settings = await readDecryptedSettings();
        const classes = filterByAbacScope(
          currentUser,
          readStore("classes", initialClasses),
          "name",
        );

        const todayRecords = allRecords
          .filter((r) => r.date === today)
          .sort((a, b) => (a.time < b.time ? 1 : -1));
        const summary = getAttendanceSummary(students, todayRecords);
        const recordedNis = new Set(todayRecords.map((r) => r.nis));
        const waitingStudents = students.filter(
          (s) => s.active !== false && !recordedNis.has(s.nis),
        );

        const classSummaries = classes.map((cls) => {
          const classStudents = students.filter(
            (s) => s.active !== false && s.className === cls.name,
          );
          const classNis = new Set(classStudents.map((s) => s.nis));
          const classTodayRecords = todayRecords.filter((r) =>
            classNis.has(r.nis),
          );
          const clsSummary = getAttendanceSummary(
            classStudents,
            classTodayRecords,
          );
          return {
            id: cls.id,
            className: cls.name,
            homeroomTeacher: cls.homeroomTeacher || "—",
            total: clsSummary.total,
            attended: clsSummary.attended,
            onTime: clsSummary.onTime,
            late: clsSummary.late,
            absentExcused: clsSummary.izin + clsSummary.sakit + clsSummary.alpa,
            izin: clsSummary.izin,
            sakit: clsSummary.sakit,
            alpa: clsSummary.alpa,
            pending: clsSummary.pending,
            rate: clsSummary.rate,
          };
        });

        const unregisteredFaceCount = students.filter(
          (s) => s.faceStatus !== "registered",
        ).length;

        return {
          date: today,
          settings,
          summary,
          classes,
          classSummaries,
          todayRecords,
          waitingStudents,
          unregisteredFaceCount,
        };
      },
    );

    // Pastikan ringkasan & daftar dashboard live FastAPI tersaring sesuai ABAC Guru
    if (currentUser?.role === "Guru") {
      const scopedClasses = filterByAbacScope(
        currentUser,
        Array.isArray(data?.classes) ? data.classes : [],
        "name",
      );
      const scopedClassSummaries = filterByAbacScope(
        currentUser,
        Array.isArray(data?.classSummaries) ? data.classSummaries : [],
        "className",
      );
      const scopedTodayRecords = filterByAbacScope(
        currentUser,
        Array.isArray(data?.todayRecords) ? data.todayRecords : [],
        "className",
      );
      const scopedWaitingStudents = filterByAbacScope(
        currentUser,
        Array.isArray(data?.waitingStudents) ? data.waitingStudents : [],
        "className",
      );

      const totals = scopedClassSummaries.reduce(
        (acc, cs) => ({
          total: acc.total + (cs.total || 0),
          attended: acc.attended + (cs.attended || 0),
          onTime: acc.onTime + (cs.onTime || 0),
          late: acc.late + (cs.late || 0),
          izin: acc.izin + (cs.izin || 0),
          sakit: acc.sakit + (cs.sakit || 0),
          alpa: acc.alpa + (cs.alpa || 0),
          pending: acc.pending + (cs.pending || 0),
        }),
        { total: 0, attended: 0, onTime: 0, late: 0, izin: 0, sakit: 0, alpa: 0, pending: 0 },
      );
      const rate =
        totals.total === 0
          ? 0
          : Math.round((totals.attended / totals.total) * 1000) / 10;

      return {
        ...data,
        classes: scopedClasses,
        classSummaries: scopedClassSummaries,
        todayRecords: scopedTodayRecords,
        waitingStudents: scopedWaitingStudents,
        summary: { ...totals, rate },
        unregisteredFaceCount: scopedWaitingStudents.filter(
          (s) => s.faceStatus !== "registered",
        ).length,
      };
    }

    return data;
  },
};

  // ============================================================================
  // 3. Data Master Murid & Kelas
  // ============================================================================
  export const studentsApi = {
    async getAll() {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "students:read");
      const data = await requestWithFallback("/students", { method: "GET" }, async () => {
        return readDecryptedStudents();
      });
      return filterByAbacScope(
        currentUser,
        Array.isArray(data) ? data : [],
        "className",
      );
    },

    async getByNis(nis) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "students:read");
      const found = await requestWithFallback(
        `/students/${encodeURIComponent(nis)}`,
        { method: "GET" },
        async () => {
          const students = await readDecryptedStudents();
          const match = students.find((s) => s.nis === nis);
          if (!match) throw new Error(`Murid dengan NIS ${nis} tidak ditemukan.`);
          return match;
        },
      );
      await enforceAccessOrThrow(currentUser, "students:read", {
        className: found.className,
      });
      return found;
    },

    async create(payload) {
      const currentUser = getStoredUser();
      const targetClass = payload.className || "X-A";
      await enforceAccessOrThrow(currentUser, "students:write", {
        className: targetClass,
      });
      return requestWithFallback(
        "/students",
        { method: "POST", body: JSON.stringify(payload) },
        async () => {

          const students = await readDecryptedStudents();
          const cleanNis = (payload.nis || "").trim();
          if (!cleanNis) throw new Error("NIS wajib diisi.");
          if (students.some((s) => s.nis === cleanNis)) {
            throw new Error(`NIS ${cleanNis} sudah terdaftar.`);
          }
          const newStudent = {
            nis: cleanNis,
            name: (payload.name || "").trim(),
            gender: payload.gender || "L",
            className: targetClass,
            active: payload.active !== false,
            faceStatus: "unregistered",
            faceSamples: { front: null, left: null, right: null },
            faceUpdatedAt: null,
            parentPhone: (payload.parentPhone || "").trim(),
          };
          await writeEncryptedStudents([newStudent, ...students]);
          if (isSupabaseConfigured()) {
            const encPhone = await encryptAESGCM(newStudent.parentPhone || "");
            await supabase.from("students").upsert({
              nis: newStudent.nis,
              name: newStudent.name,
              gender: newStudent.gender,
              class_name: newStudent.className,
              active: newStudent.active,
              face_status: newStudent.faceStatus,
              face_updated_at: newStudent.faceUpdatedAt,
              parent_phone: encPhone,
            });
          }
          await appendAudit(
            "Tambah Data Murid",
            `Menambahkan murid baru ${newStudent.name} (${newStudent.nis}) ke kelas ${newStudent.className}.`,
            { resource: `students:${newStudent.className}` },
          );
          return newStudent;
        },
      );
    },

    async update(nis, payload) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(
        currentUser,
        "students:write",
        payload.className ? { className: payload.className } : {},
      );
      return requestWithFallback(
        `/students/${encodeURIComponent(nis)}`,
        { method: "PUT", body: JSON.stringify(payload) },
        async () => {
          const currentUser = getStoredUser();
          const students = await readDecryptedStudents();
          const idx = students.findIndex((s) => s.nis === nis);
          if (idx === -1) throw new Error("Data murid tidak ditemukan.");

          await enforceAccessOrThrow(currentUser, "students:write", {
            className: students[idx].className,
          });

          const updated = {
            ...students[idx],
            name:
              payload.name !== undefined
                ? payload.name.trim()
                : students[idx].name,
            gender: payload.gender ?? students[idx].gender,
            className: payload.className ?? students[idx].className,
            active:
              payload.active !== undefined
                ? payload.active
                : students[idx].active,
            parentPhone:
              payload.parentPhone !== undefined
                ? payload.parentPhone.trim()
                : students[idx].parentPhone,
          };

          const next = [...students];
          next[idx] = updated;
          await writeEncryptedStudents(next);
          if (isSupabaseConfigured()) {
            const encPhone = await encryptAESGCM(updated.parentPhone || "");
            await supabase
              .from("students")
              .update({
                name: updated.name,
                gender: updated.gender,
                class_name: updated.className,
                active: updated.active,
                parent_phone: encPhone,
              })
              .eq("nis", nis);
          }

          const records = readStore("attendance", buildInitialAttendanceRecords);
          const syncedRecords = records.map((r) =>
            r.nis === nis
              ? { ...r, name: updated.name, className: updated.className }
              : r,
          );
          writeStore("attendance", syncedRecords);

          await appendAudit(
            "Pembaruan Data Murid",
            `Memperbarui biodata murid ${updated.name} (${updated.nis}, kelas ${updated.className}).`,
            { resource: `students:${updated.className}` },
          );
          return updated;
        },
      );
    },

    async remove(nis) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "students:delete");
      return requestWithFallback(
        `/students/${encodeURIComponent(nis)}`,
        { method: "DELETE" },
        async () => {
          const currentUser = getStoredUser();
          const students = await readDecryptedStudents();
          const target = students.find((s) => s.nis === nis);
          if (!target) throw new Error("Data murid tidak ditemukan.");
          await enforceAccessOrThrow(currentUser, "students:delete", {
            className: target.className,
          });

          await writeEncryptedStudents(students.filter((s) => s.nis !== nis));
          if (isSupabaseConfigured()) {
            await supabase.from("students").delete().eq("nis", nis);
          }
          await appendAudit(
            "Hapus Data Murid",
            `Menghapus data murid ${target.name} (${target.nis}) dari kelas ${target.className}.`,
            { resource: `students:${target.className}`, severity: "WARN" },
          );
          return { success: true };
        },
      );
    },

    async uploadFaces(nis, faceSamples) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "students:faces");
      const formData = new FormData();
      formData.append("samples", JSON.stringify(faceSamples));
      return requestWithFallback(
        `/students/${encodeURIComponent(nis)}/faces`,
        { method: "POST", body: formData },
        async () => {
          const currentUser = getStoredUser();
          const students = await readDecryptedStudents();
          const idx = students.findIndex((s) => s.nis === nis);
          if (idx === -1) throw new Error("Data murid tidak ditemukan.");

          await enforceAccessOrThrow(currentUser, "students:faces", {
            className: students[idx].className,
          });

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
          await writeEncryptedStudents(next);
          if (isSupabaseConfigured()) {
            const encPhone = await encryptAESGCM(updated.parentPhone || "");
            await supabase
              .from("students")
              .update({
                name: updated.name,
                gender: updated.gender,
                class_name: updated.className,
                active: updated.active,
                parent_phone: encPhone,
              })
              .eq("nis", nis);
          }

          const poseCount = [
            mergedSamples.front,
            mergedSamples.left,
            mergedSamples.right,
          ].filter(Boolean).length;
          await appendAudit(
            "Registrasi Dataset Wajah",
            `Menyimpan ${poseCount}/3 sampel wajah untuk ${updated.name} (${updated.nis}).`,
            { resource: `students:${updated.className}` },
          );
          return updated;
        },
      );
    },

    async importBulk(validRows) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "students:import");
      return requestWithFallback(
        "/students/import",
        { method: "POST", body: JSON.stringify({ students: validRows }) },
        async () => {
          const currentUser = getStoredUser();
          await enforceAccessOrThrow(currentUser, "students:import");

          const students = await readDecryptedStudents();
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

          await writeEncryptedStudents([...inserted, ...students]);
          await appendAudit(
            "Import Murid Massal",
            `Berhasil mengimpor ${inserted.length} data murid baru dari file CSV.`,
            { resource: "students:import" },
          );
          return { importedCount: inserted.length, students: inserted };
        },
      );
    },
  };

  export const classesApi = {
    async getAll() {
      const currentUser = getStoredUser();
      const data = await requestWithFallback("/classes", { method: "GET" }, () => {
        return readStore("classes", initialClasses);
      });
      return filterByAbacScope(
        currentUser,
        Array.isArray(data) ? data : [],
        "name",
      );
    },

    async create(payload) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "classes:write");
      return requestWithFallback(
        "/classes",
        { method: "POST", body: JSON.stringify(payload) },
        async () => {
          const currentUser = getStoredUser();
          await enforceAccessOrThrow(currentUser, "classes:write");

          const classes = readStore("classes", initialClasses);
          const cleanName = (payload.name || "").trim();
          if (!cleanName) throw new Error("Nama kelas wajib diisi.");
          if (
            classes.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())
          ) {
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
          await appendAudit(
            "Tambah Kelas",
            `Menambahkan rombongan belajar ${created.name} (${created.academicYear}).`,
            { resource: `classes:${created.name}` },
          );
          return created;
        },
      );
    },

    async update(id, payload) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "classes:write");
      return requestWithFallback(
        `/classes/${encodeURIComponent(id)}`,
        { method: "PUT", body: JSON.stringify(payload) },
        async () => {
          const currentUser = getStoredUser();
          await enforceAccessOrThrow(currentUser, "classes:write");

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

          if (oldName !== updated.name) {
            const students = await readDecryptedStudents();
            await writeEncryptedStudents(
              students.map((s) =>
                s.className === oldName ? { ...s, className: updated.name } : s,
              ),
            );
            const records = readStore(
              "attendance",
              buildInitialAttendanceRecords,
            );
            writeStore(
              "attendance",
              records.map((r) =>
                r.className === oldName ? { ...r, className: updated.name } : r,
              ),
            );
          }

          await appendAudit(
            "Pembaruan Kelas",
            `Memperbarui rombongan belajar ${updated.name}.`,
            { resource: `classes:${updated.name}` },
          );
          return updated;
        },
      );
    },

    async remove(id) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "classes:delete");
      return requestWithFallback(
        `/classes/${encodeURIComponent(id)}`,
        { method: "DELETE" },
        async () => {
          const currentUser = getStoredUser();
          await enforceAccessOrThrow(currentUser, "classes:delete");

          const classes = readStore("classes", initialClasses);
          const target = classes.find((c) => c.id === id);
          if (!target) throw new Error("Kelas tidak ditemukan.");
          const students = await readDecryptedStudents();
          const memberCount = students.filter(
            (s) => s.className === target.name,
          ).length;
          if (memberCount > 0) {
            throw new Error(
              `Kelas ${target.name} masih memiliki ${memberCount} murid. Pindahkan murid terlebih dahulu sebelum menghapus.`,
            );
          }
          writeStore(
            "classes",
            classes.filter((c) => c.id !== id),
          );
          await appendAudit("Hapus Kelas", `Menghapus kelas ${target.name}.`, {
            resource: `classes:${target.name}`,
            severity: "WARN",
          });
          return { success: true };
        },
      );
    },
  };

  // ============================================================================
  // 4. Pengaturan, Libur, Pengguna, Audit Logs, Health Check
  // ============================================================================
  export const settingsApi = {
    async getSettings() {
      return requestWithFallback("/settings", { method: "GET" }, async () => {
        return readDecryptedSettings();
      });
    },

    async updateSettings(payload) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "settings:write");
      return requestWithFallback(
        "/settings",
        { method: "PUT", body: JSON.stringify(payload) },
        async () => {
          const currentUser = getStoredUser();
          await enforceAccessOrThrow(currentUser, "settings:write");

          const current = await readDecryptedSettings();
          const updated = { ...current, ...payload };
          await writeEncryptedSettings(updated);
          await appendAudit(
            "Pembaruan Pengaturan",
            `Memperbarui aturan presensi: jam masuk ${updated.jamMasuk} WIB, toleransi ${updated.toleransiMenit} menit, sesi pulang ${updated.enableCheckout ? "Aktif" : "Nonaktif"
            }.`,
            { resource: "settings:system" },
          );
          return updated;
        },
      );
    },

    async getHolidays() {
      return requestWithFallback("/holidays", { method: "GET" }, () => {
        const list = readStore("holidays", initialHolidays);
        return [...list].sort((a, b) => (a.date > b.date ? 1 : -1));
      });
    },

    async createHoliday(payload) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "settings:write");
      return requestWithFallback(
        "/holidays",
        { method: "POST", body: JSON.stringify(payload) },
        async () => {
          const currentUser = getStoredUser();
          await enforceAccessOrThrow(currentUser, "settings:write");

          const list = readStore("holidays", initialHolidays);
          if (!payload.date || !payload.title?.trim()) {
            throw new Error("Tanggal dan keterangan hari libur wajib diisi.");
          }
          if (list.some((h) => h.date === payload.date)) {
            throw new Error(
              `Tanggal ${payload.date} sudah tercatat di kalender libur.`,
            );
          }
          const created = {
            id: `hol-${Date.now()}`,
            date: payload.date,
            title: payload.title.trim(),
            category: payload.category || "Libur Akademik",
          };
          writeStore("holidays", [...list, created]);
          await appendAudit(
            "Tambah Hari Libur",
            `Menambahkan hari libur "${created.title}" (${created.date}).`,
            { resource: "settings:holidays" },
          );
          return created;
        },
      );
    },

    async deleteHoliday(id) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "settings:write");
      return requestWithFallback(
        `/holidays/${encodeURIComponent(id)}`,
        { method: "DELETE" },
        async () => {
          const currentUser = getStoredUser();
          await enforceAccessOrThrow(currentUser, "settings:write");

          const list = readStore("holidays", initialHolidays);
          const target = list.find((h) => h.id === id);
          writeStore(
            "holidays",
            list.filter((h) => h.id !== id),
          );
          if (target) {
            await appendAudit(
              "Hapus Hari Libur",
              `Menghapus hari libur "${target.title}" (${target.date}).`,
              { resource: "settings:holidays", severity: "WARN" },
            );
          }
          return { success: true };
        },
      );
    },

    async getUsers() {
      return requestWithFallback("/users", { method: "GET" }, async () => {
        const users = await readUsersFromStoreOrDb();
        return users.map(({ passwordHash, ...rest }) => ({
          ...rest,
          ...resolveUserAttributes(rest),
        }));
      });
    },

    async createUser(payload) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "users:manage");
      return requestWithFallback(
        "/users",
        { method: "POST", body: JSON.stringify(payload) },
        async () => {
          const currentUser = getStoredUser();
          await enforceAccessOrThrow(currentUser, "users:manage");

          const users = await readUsersFromStoreOrDb();
          const username = (payload.username || "").trim().toLowerCase();
          if (!username || !payload.name?.trim()) {
            throw new Error("Username dan nama lengkap wajib diisi.");
          }
          if (users.some((u) => u.username.toLowerCase() === username)) {
            throw new Error(`Username "${username}" sudah digunakan.`);
          }
          const hashedPassword = await hashPasswordPBKDF2(
            payload.password || "sikece123",
          );
          const role = payload.role === "Admin" ? "Admin" : "Guru";
          const defaultAttrs = resolveUserAttributes({ role });
          const created = {
            id: `usr-${Date.now()}`,
            username,
            nip: (payload.nip || "").trim(),
            name: payload.name.trim(),
            role,
            position: (payload.position || role || "Staf Sekolah").trim(),
            department: defaultAttrs.department,
            assignedClasses:
              payload.assignedClasses || defaultAttrs.assignedClasses,
            clearanceLevel: defaultAttrs.clearanceLevel,
            mfaEnabled: defaultAttrs.mfaEnabled,
            email: (payload.email || "").trim(),
            active: payload.active !== false,
            passwordHash: hashedPassword,
          };
          writeStore("users", [...users, created]);
          if (isSupabaseConfigured()) {
            const { error: dbErr } = await supabase.from("users").insert({
              id: created.id,
              username: created.username,
              nip: created.nip,
              name: created.name,
              role: created.role,
              position: created.position,
              department: created.department,
              assigned_classes: created.assignedClasses,
              clearance_level: created.clearanceLevel,
              mfa_enabled: created.mfaEnabled,
              email: created.email,
              active: created.active,
              password_hash: created.passwordHash,
            });
            if (dbErr) {
              console.error("[Supabase users sync error]", dbErr);
              throw new Error(`Gagal sinkron ke Supabase: ${dbErr.message}`);
            }
          }
          await appendAudit(
            "Tambah Akun Pengguna",
            `Membuat akun ${created.name} (${created.role}) dengan password hash PBKDF2.`,
            { resource: "settings:users" },
          );
          const { passwordHash, ...safeUser } = created;
          return safeUser;
        },
      );
    },

    async updateUser(id, payload) {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "users:manage");
      return requestWithFallback(
        `/users/${encodeURIComponent(id)}`,
        { method: "PUT", body: JSON.stringify(payload) },
        async () => {
          const currentUser = getStoredUser();
          await enforceAccessOrThrow(currentUser, "users:manage");

          const users = await readUsersFromStoreOrDb();
          const idx = users.findIndex((u) => u.id === id);
          if (idx === -1) throw new Error("Akun pengguna tidak ditemukan.");
          const nextPasswordHash = payload.password
            ? await hashPasswordPBKDF2(payload.password)
            : undefined;
          const updated = {
            ...users[idx],
            name:
              payload.name !== undefined ? payload.name.trim() : users[idx].name,
            nip: payload.nip !== undefined ? payload.nip.trim() : users[idx].nip,
            role: payload.role ?? users[idx].role,
            position:
              payload.position !== undefined
                ? payload.position.trim()
                : users[idx].position,
            email:
              payload.email !== undefined
                ? payload.email.trim()
                : users[idx].email,
            active:
              payload.active !== undefined ? payload.active : users[idx].active,
            ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
          };
          const next = [...users];
          next[idx] = updated;
          writeStore("users", next);
          if (isSupabaseConfigured()) {
            const { error: dbErr } = await supabase
              .from("users")
              .update({
                name: updated.name,
                nip: updated.nip,
                role: updated.role,
                position: updated.position,
                email: updated.email,
                active: updated.active,
                ...(nextPasswordHash ? { password_hash: nextPasswordHash } : {}),
                updated_at: new Date().toISOString(),
              })
              .eq("id", id);
            if (dbErr) {
              console.error("[Supabase users sync error]", dbErr);
              throw new Error(`Gagal sinkron ke Supabase: ${dbErr.message}`);
            }
          }
          await appendAudit(
            "Pembaruan Akun Pengguna",
            `Memperbarui akun ${updated.name} (Status: ${updated.active ? "Aktif" : "Nonaktif"}${nextPasswordHash ? ", password diperbarui" : ""
            }).`,
            { resource: "settings:users" },
          );
          const { passwordHash, ...safeUser } = updated;
          return safeUser;
        },
      );
    },

    async getAuditLogs() {
      const currentUser = getStoredUser();
      await enforceAccessOrThrow(currentUser, "audit:view");
      return requestWithFallback("/audit-logs", { method: "GET" }, async () => {
        return getAuditTrail();
      });
    },

    async getHealth() {
      if (API_BASE_URL) {
        try {
          const controller = new AbortController();
          const tid = setTimeout(() => controller.abort(), 2000);
          const res = await fetch(`${API_BASE_URL}/health`, {
            signal: controller.signal,
          });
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

// ============================================================================
// 5. GPS Geofencing & Monitoring Lokasi Guru
// ============================================================================
export const gpsApi = {
  async checkIn(payload) {
    const saveLocal = async () => {
      const cfg = await readDecryptedSettings();
      const geo = evaluateGeofence(
        { lat: payload.lat, lng: payload.lng },
        cfg
      );
      const entry = {
        userId: payload.userId,
        username: payload.username || "",
        name: payload.name,
        role: payload.role || "Guru",
        position: payload.position || "",
        assignedClasses: payload.assignedClasses || ["XI-IPA"],
        lat: Number(payload.lat),
        lng: Number(payload.lng),
        accuracy: payload.accuracy ?? null,
        distanceMeters: geo.distanceMeters,
        withinGeofence: geo.withinGeofence,
        updatedAt: `${getTodayISO(0)} ${getCurrentTimeWIB()}`,
      };
      const existing = readStore("guru_locations", []);
      const idx = existing.findIndex((i) => i.userId === entry.userId);
      const next = [...existing];
      if (idx >= 0) next[idx] = entry;
      else next.unshift(entry);
      writeStore("guru_locations", next);
      return entry;
    };

    // Simpan lokal agar fallback UI tetap sinkron
    const localEntry = await saveLocal();
    return requestWithFallback(
      "/gps/checkin",
      { method: "POST", body: JSON.stringify(payload) },
      () => localEntry
    );
  },

  async getLocations() {
    const currentUser = getStoredUser();
    await enforceAccessOrThrow(currentUser, "gps:monitor");
    return requestWithFallback("/gps/locations", { method: "GET" }, async () => {
      const cfg = await readDecryptedSettings();
      const rawLocations = readStore("guru_locations", []);
      const locations = rawLocations.map((item) => {
        const geo = evaluateGeofence({ lat: item.lat, lng: item.lng }, cfg);
        return {
          ...item,
          distanceMeters: geo.distanceMeters,
          withinGeofence: geo.withinGeofence,
        };
      });
      return {
        geofence: {
          schoolLat: Number(cfg.schoolLat ?? DEFAULT_GEOFENCE.schoolLat),
          schoolLng: Number(cfg.schoolLng ?? DEFAULT_GEOFENCE.schoolLng),
          geofenceRadiusMeters: Number(
            cfg.geofenceRadiusMeters ?? DEFAULT_GEOFENCE.geofenceRadiusMeters
          ),
          enforceGeofenceForGuru:
            cfg.enforceGeofenceForGuru !== undefined
              ? Boolean(cfg.enforceGeofenceForGuru)
              : true,
        },
        locations,
      };
    });
  },
};
