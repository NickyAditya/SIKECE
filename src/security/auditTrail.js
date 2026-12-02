/**
 * Tamper-Evident Audit Trail berbasis SHA-256 Hash Chaining.
 * Setiap entri audit mengikat hash dari entri sebelumnya (prevHash),
 * sehingga setiap upaya modifikasi atau penghapusan entri di localStorage
 * akan langsung terdeteksi oleh fungsi verifyAuditChain().
 */

import { initialAuditLogs } from "../data/dummyData";
import { getCurrentTimeWIB, getTodayISO } from "../utils/attendanceUtils";
import { sha256Hex } from "./crypto";

const STORAGE_PREFIX = "sikece_admin_v1_";
const CHAIN_STORAGE_KEY = `${STORAGE_PREFIX}audit_logs_chain`;
const USER_KEY = `${STORAGE_PREFIX}current_user`;
export const GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000";

function getStoredActor() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function computeEntryHash(entry) {
  const canonical = JSON.stringify({
    index: entry.index,
    timestamp: entry.timestamp,
    actorId: entry.actorId,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    action: entry.action,
    resource: entry.resource,
    decision: entry.decision,
    severity: entry.severity,
    detail: entry.detail,
    prevHash: entry.prevHash,
  });
  return sha256Hex(canonical);
}

async function seedInitialChain() {
  // Urutkan dari yang paling lama ke terbaru untuk rantai kronologis (index 0 -> N)
  const chronological = [...initialAuditLogs].reverse();
  const chain = [];
  let prevHash = GENESIS_HASH;

  for (let i = 0; i < chronological.length; i += 1) {
    const src = chronological[i];
    const entryBase = {
      id: src.id || `log-seed-${i + 1}`,
      index: i,
      timestamp: src.timestamp,
      actorId: src.role === "Admin" ? "usr-1" : src.role === "Operator TU" ? "usr-2" : "usr-3",
      actorName: src.actor,
      actorRole: src.role,
      actor: src.actor,
      role: src.role,
      action: src.action,
      resource: "system",
      decision: "ALLOW",
      severity: "INFO",
      detail: src.detail,
      metadata: { seeded: true },
      prevHash,
    };
    const hash = await computeEntryHash(entryBase);
    chain.push({ ...entryBase, hash });
    prevHash = hash;
  }

  localStorage.setItem(CHAIN_STORAGE_KEY, JSON.stringify(chain));
  return chain;
}

async function readChainChronological() {
  try {
    const raw = localStorage.getItem(CHAIN_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback ke seed ulang jika corrupt
  }
  return seedInitialChain();
}

/**
 * Menambahkan event baru ke dalam Audit Trail dengan Hash Chaining SHA-256.
 */
export async function appendAuditEvent({
  action,
  detail,
  resource = "system",
  decision = "ALLOW",
  severity = "INFO",
  actorOverride = null,
  metadata = {},
}) {
  const chain = await readChainChronological();
  const currentUser = actorOverride || getStoredActor();
  const lastEntry = chain[chain.length - 1];
  const prevHash = lastEntry ? lastEntry.hash : GENESIS_HASH;
  const index = chain.length;

  const actorId = currentUser?.id || "anonymous";
  const actorName = currentUser?.name || "Sistem / Anonim";
  const actorRole = currentUser?.role || "Guest";

  const entryBase = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    index,
    timestamp: `${getTodayISO(0)} ${getCurrentTimeWIB()}`,
    actorId,
    actorName,
    actorRole,
    // Kompatibilitas dengan tampilan UI yang memakai actor & role
    actor: actorName,
    role: actorRole,
    action,
    resource,
    decision,
    severity,
    detail,
    metadata,
    prevHash,
  };

  const hash = await computeEntryHash(entryBase);
  const finalEntry = { ...entryBase, hash };
  const nextChain = [...chain, finalEntry];

  try {
    localStorage.setItem(CHAIN_STORAGE_KEY, JSON.stringify(nextChain));
  } catch {
    // ignore quota error
  }

  return finalEntry;
}

/**
 * Mengembalikan seluruh audit trail (urutan terbaru di atas untuk UI).
 */
export async function getAuditTrail() {
  const chain = await readChainChronological();
  return [...chain].reverse();
}

/**
 * Memverifikasi keutuhan seluruh rantai hash SHA-256 dari genesis hingga entri terbaru.
 */
export async function verifyAuditChain() {
  const chain = await readChainChronological();
  let expectedPrevHash = GENESIS_HASH;

  for (let i = 0; i < chain.length; i += 1) {
    const entry = chain[i];
    if (entry.index !== i) {
      return {
        valid: false,
        total: chain.length,
        brokenAtIndex: i,
        reason: `Urutan indeks rusak pada entri ke-${i} (ditemukan index=${entry.index}). Kemungkinan ada log yang dihapus/disisipkan.`,
      };
    }
    if (entry.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        total: chain.length,
        brokenAtIndex: i,
        reason: `prevHash tidak cocok pada entri #${i} (${entry.action}). Rantai sebelumnya telah dimodifikasi.`,
      };
    }
    const recomputed = await computeEntryHash(entry);
    if (recomputed !== entry.hash) {
      return {
        valid: false,
        total: chain.length,
        brokenAtIndex: i,
        reason: `Hash SHA-256 tidak cocok pada entri #${i} (${entry.action}). Konten log telah diubah!`,
      };
    }
    expectedPrevHash = entry.hash;
  }

  return {
    valid: true,
    total: chain.length,
    brokenAtIndex: null,
    latestHash: expectedPrevHash,
    reason: `Seluruh ${chain.length} entri audit terverifikasi utuh dan bebas manipulasi.`,
  };
}

export async function exportAuditTrailJSON() {
  const chain = await readChainChronological();
  const verification = await verifyAuditChain();
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      system: "SIKECE MA Sirnamiskin",
      integrity: verification,
      entries: chain,
    },
    null,
    2
  );
}
