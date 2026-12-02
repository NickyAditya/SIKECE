/**
 * Tamper-Evident Audit Trail berbasis SHA-256 Hash Chaining + Supabase Realtime Sync.
 * - Setiap event dicatat dengan hash berantai lokal (prevHash -> hash) dan clientInfo.
 * - Jika Supabase dikonfigurasi (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY), event otomatis
 *   dikirim ke tabel PostgreSQL `public.audit_logs` agar Blue Team (Admin) dapat memantau
 *   seluruh aktivitas Red Team secara real-time lintas perangkat.
 */

import { initialAuditLogs } from "../data/dummyData";
import { isSupabaseConfigured, supabase } from "../services/supabaseClient";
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

function captureClientInfo() {
  if (typeof window === "undefined") return {};
  return {
    path: window.location.pathname,
    userAgent: navigator.userAgent?.slice(0, 140) || "",
    language: navigator.language || "id",
  };
}

function mapSupabaseRowToEntry(row) {
  return {
    id: row.id,
    index: row.seq_index ?? 0,
    timestamp: row.timestamp,
    actorId: row.actor_id,
    actorName: row.actor_name,
    actorRole: row.actor_role,
    actor: row.actor_name,
    role: row.actor_role,
    action: row.action,
    resource: row.resource,
    decision: row.decision,
    severity: row.severity,
    detail: row.detail,
    clientInfo: row.client_info || {},
    metadata: row.metadata || {},
    prevHash: row.prev_hash,
    hash: row.hash,
    createdAt: row.created_at,
  };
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
      clientInfo: {},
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
    // fallback ke seed ulang
  }
  return seedInitialChain();
}

/**
 * Menambahkan event baru ke dalam Audit Trail lokal (Hash Chaining) + Supabase Realtime PostgreSQL.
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
  const actorName = currentUser?.name || "Sistem / Pentester Anonim";
  const actorRole = currentUser?.role || "Guest";
  const clientInfo = captureClientInfo();

  const entryBase = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    index,
    timestamp: `${getTodayISO(0)} ${getCurrentTimeWIB()}`,
    actorId,
    actorName,
    actorRole,
    actor: actorName,
    role: actorRole,
    action,
    resource,
    decision,
    severity,
    detail,
    clientInfo,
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

  if (isSupabaseConfigured()) {
    try {
      await supabase.from("audit_logs").insert({
        id: finalEntry.id,
        seq_index: finalEntry.index,
        timestamp: finalEntry.timestamp,
        actor_id: finalEntry.actorId,
        actor_name: finalEntry.actorName,
        actor_role: finalEntry.actorRole,
        action: finalEntry.action,
        resource: finalEntry.resource,
        decision: finalEntry.decision,
        severity: finalEntry.severity,
        detail: finalEntry.detail,
        client_info: finalEntry.clientInfo,
        metadata: finalEntry.metadata,
        prev_hash: finalEntry.prevHash,
        hash: finalEntry.hash,
      });
    } catch {
      // Tetap aman jika koneksi Supabase sementara gagal
    }
  }

  return finalEntry;
}

/**
 * Mengambil audit trail terpusat dari Supabase (jika aktif) atau fallback lokal.
 */
export async function getAuditTrail() {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map(mapSupabaseRowToEntry);
      }
    } catch {
      // fallback ke localStorage
    }
  }
  const chain = await readChainChronological();
  return [...chain].reverse();
}

/**
 * Subscribe event INSERT secara real-time untuk dashboard Blue Team (Admin).
 */
export function subscribeAuditRealtime(onInsert) {
  if (!isSupabaseConfigured()) return () => {};

  const channel = supabase
    .channel("sikece-blue-team-monitor")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "audit_logs" },
      (payload) => {
        if (payload?.new && typeof onInsert === "function") {
          onInsert(mapSupabaseRowToEntry(payload.new));
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Memverifikasi keutuhan rantai hash SHA-256 lokal dari genesis hingga entri terbaru.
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
    reason: `Seluruh ${chain.length} entri audit lokal terverifikasi utuh dan bebas manipulasi.`,
  };
}

export async function exportAuditTrailJSON() {
  const entries = await getAuditTrail();
  const verification = await verifyAuditChain();
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      system: "SIKECE MA Sirnamiskin",
      source: isSupabaseConfigured() ? "supabase_postgresql" : "local_storage",
      integrity: verification,
      entries,
    },
    null,
    2
  );
}
