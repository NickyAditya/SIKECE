/**
 * Kebijakan Kontrol Akses Hibrida: RBAC (Role-Based) + ABAC (Attribute-Based).
 *
 * 1. RBAC: Menentukan izin aksi berdasarkan Role (Admin, Operator TU, Guru).
 * 2. ABAC: Mengevaluasi atribut Subject (active, assignedClasses, clearanceLevel),
 *    Resource (className, sensitivity), dan Environment (jam operasional).
 */

import { appendAuditEvent } from "./auditTrail";

export const ROLES = {
  ADMIN: "Admin",
  OPERATOR: "Operator TU",
  GURU: "Guru",
};

export const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: [
    "dashboard:view",
    "scan:operate",
    "students:read",
    "students:write",
    "students:delete",
    "students:import",
    "students:faces",
    "classes:read",
    "classes:write",
    "classes:delete",
    "attendance:read",
    "attendance:manual",
    "recap:read",
    "settings:read",
    "settings:write",
    "users:manage",
    "security:view",
    "audit:view",
    "audit:verify",
  ],
  [ROLES.OPERATOR]: [
    "dashboard:view",
    "scan:operate",
    "students:read",
    "students:write",
    "students:import",
    "students:faces",
    "classes:read",
    "attendance:read",
    "attendance:manual",
    "recap:read",
    "security:view",
    "audit:view",
  ],
  [ROLES.GURU]: [
    "dashboard:view",
    "students:read",
    "attendance:read",
    "attendance:manual",
    "recap:read",
    "security:view",
  ],
};

export const ACTION_LABELS = {
  "dashboard:view": "Lihat Dashboard",
  "scan:operate": "Operasikan Kamera Scan",
  "students:read": "Lihat Data Murid",
  "students:write": "Tambah/Ubah Data Murid",
  "students:delete": "Hapus Data Murid",
  "students:import": "Import Massal CSV",
  "students:faces": "Registrasi Dataset Wajah",
  "classes:read": "Lihat Data Kelas",
  "classes:write": "Tambah/Ubah Kelas",
  "classes:delete": "Hapus Kelas",
  "attendance:read": "Lihat Riwayat Presensi",
  "attendance:manual": "Koreksi Presensi Manual",
  "recap:read": "Lihat & Ekspor Rekap",
  "settings:read": "Lihat Pengaturan Sistem",
  "settings:write": "Ubah Pengaturan & Libur",
  "users:manage": "Kelola Akun Pengguna",
  "security:view": "Lihat Security Center",
  "audit:view": "Lihat Audit Trail",
  "audit:verify": "Verifikasi Integritas Audit",
};

/**
 * Normalisasi atribut ABAC user apabila akun lama belum memilikinya.
 */
export function resolveUserAttributes(user) {
  if (!user) return null;
  if (user.role === ROLES.ADMIN) {
    return {
      assignedClasses: user.assignedClasses || ["*"],
      department: user.department || "Tata Usaha",
      clearanceLevel: user.clearanceLevel ?? 3,
      mfaEnabled: user.mfaEnabled ?? true,
    };
  }
  if (user.role === ROLES.OPERATOR) {
    return {
      assignedClasses: user.assignedClasses || ["*"],
      department: user.department || "Operasional",
      clearanceLevel: user.clearanceLevel ?? 2,
      mfaEnabled: user.mfaEnabled ?? false,
    };
  }
  return {
    assignedClasses: user.assignedClasses || ["XI-IPA"],
    department: user.department || "Akademik",
    clearanceLevel: user.clearanceLevel ?? 1,
    mfaEnabled: user.mfaEnabled ?? false,
  };
}

/**
 * Evaluasi kebijakan RBAC + ABAC secara sinkron (untuk UI & Service Guard).
 *
 * @param {object} user - Subject (user yang sedang login)
 * @param {string} action - Nama permission/aksi
 * @param {object} resource - Atribut resource (mis. { className: "X-A" })
 * @param {object} env - Atribut environment (mis. { hour: 22, overrideReason: "" })
 * @returns {{ allowed: boolean, reason: string, ruleType: "RBAC" | "ABAC" }}
 */
export function evaluateAccess(user, action, resource = {}, env = {}) {
  // 1. ABAC Subject Status Check
  if (!user) {
    return {
      allowed: false,
      ruleType: "ABAC",
      reason: "Subjek tidak terautentikasi (sesi tidak ditemukan).",
    };
  }

  if (user.active === false) {
    return {
      allowed: false,
      ruleType: "ABAC",
      reason: "Akun pengguna dalam status nonaktif (active=false).",
    };
  }

  // 2. RBAC Role Permission Check
  const permissions = ROLE_PERMISSIONS[user.role] || [];
  if (!permissions.includes(action)) {
    return {
      allowed: false,
      ruleType: "RBAC",
      reason: `Role "${user.role}" tidak memiliki izin RBAC untuk aksi "${action}".`,
    };
  }

  const attrs = resolveUserAttributes(user);

  // 3. ABAC Subject-Resource Scope Check (Wali Kelas / Guru)
  if (
    user.role === ROLES.GURU &&
    resource?.className &&
    resource.className !== "Semua Kelas" &&
    !attrs.assignedClasses.includes("*") &&
    !attrs.assignedClasses.includes(resource.className)
  ) {
    return {
      allowed: false,
      ruleType: "ABAC",
      reason: `Akses lintas kelas ditolak (ABAC): ${user.name} hanya diizinkan mengakses kelas [${attrs.assignedClasses.join(", ")}], bukan "${resource.className}".`,
    };
  }

  // 4. ABAC Environment Time-Window Check untuk Operator TU saat koreksi manual
  if (action === "attendance:manual" && user.role === ROLES.OPERATOR) {
    const currentHour =
      typeof env.hour === "number" ? env.hour : new Date().getHours();
    const isOperationalHours = currentHour >= 6 && currentHour < 17;
    const hasOverrideReason = Boolean(env.overrideReason && env.overrideReason.trim().length >= 5);

    if (!isOperationalHours && !hasOverrideReason) {
      return {
        allowed: false,
        ruleType: "ABAC",
        reason: `Akses ditolak (ABAC Environment): Operator TU hanya dapat melakukan koreksi presensi pada jam operasional 06:00–17:00 WIB (saat ini pukul ${String(currentHour).padStart(2, "0")}:00). Sertakan catatan alasan minimal 5 karakter atau minta otorisasi Admin.`,
      };
    }
  }

  return {
    allowed: true,
    ruleType: resource?.className || env?.hour !== undefined ? "ABAC" : "RBAC",
    reason: `Diizinkan oleh kebijakan ${user.role} (${attrs.department}, Clearance L${attrs.clearanceLevel}).`,
  };
}

/**
 * Helper penegakan akses di lapisan service: melempar Error & mencatat DENY ke Audit Trail.
 */
export async function enforceAccessOrThrow(user, action, resource = {}, env = {}) {
  const decision = evaluateAccess(user, action, resource, env);
  if (!decision.allowed) {
    await appendAuditEvent({
      action: `Akses Ditolak (${decision.ruleType})`,
      resource: resource?.className ? `${action}:${resource.className}` : action,
      decision: "DENY",
      severity: "WARN",
      actorOverride: user,
      detail: decision.reason,
      metadata: { action, resource, env },
    });
    throw new Error(decision.reason);
  }
  return decision;
}

/**
 * Filter array record/murid berdasarkan scope ABAC user (khususnya role Guru).
 */
export function filterByAbacScope(user, items = [], classField = "className") {
  if (!user) return [];
  const attrs = resolveUserAttributes(user);
  if (attrs.assignedClasses.includes("*")) return items;
  return items.filter((item) => attrs.assignedClasses.includes(item[classField]));
}
