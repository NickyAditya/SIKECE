/**
 * Modul Kriptografi Client-Side berbasis Web Crypto API (crypto.subtle).
 * Menyediakan:
 * - SHA-256 hashing (untuk Audit Trail Hash Chaining & PKCE S256)
 * - PBKDF2-HMAC-SHA256 (100.000 iterasi + salt) untuk hashing password
 * - AES-256-GCM (IV 12-byte acak) untuk enkripsi data PII sensitif
 * - JWT HS256 (HMAC-SHA256) signing & verification untuk OAuth 2.0 / OIDC
 * - PKCE S256 & Data Masking
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

// Key material simulasi untuk mode frontend-only (Option A).
// Pada arsitektur produksi, kunci ini disimpan di KMS/HSM atau environment backend.
export const SIM_AES_KEY_MATERIAL = "sikece-aes256-gcm-master-key-v1-masirnamiskin";
export const SIM_JWT_SECRET = "sikece-oidc-hmac-sha256-signing-secret-2026";
export const ENCRYPTED_PREFIX = "enc:v1:";

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlToBytes(b64url) {
  const padded = b64url.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64url.length + 3) % 4);
  return base64ToBytes(padded);
}

export function stringToBase64Url(str) {
  return bytesToBase64Url(textEncoder.encode(str));
}

export function base64UrlToString(b64url) {
  return textDecoder.decode(base64UrlToBytes(b64url));
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Bytes(input) {
  const data = typeof input === "string" ? textEncoder.encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(digest);
}

export async function sha256Hex(input) {
  const bytes = await sha256Bytes(input);
  return bytesToHex(bytes);
}

export function generateRandomString(byteLength = 24) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export function generateSalt(byteLength = 16) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

// ============================================================================
// PBKDF2-HMAC-SHA256 Password Hashing
// ============================================================================
export async function hashPasswordPBKDF2(password, salt = generateSalt(), iterations = 100000) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: textEncoder.encode(salt),
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  const hashHex = bytesToHex(new Uint8Array(derivedBits));
  return `pbkdf2$${iterations}$${salt}$${hashHex}`;
}

export async function verifyPasswordPBKDF2(password, storedHash) {
  if (!storedHash || typeof password !== "string") return false;

  if (storedHash.startsWith("pbkdf2$")) {
    const parts = storedHash.split("$");
    if (parts.length !== 4) return false;
    const iterations = Number(parts[1]);
    const salt = parts[2];
    const expected = parts[3];
    if (!iterations || !salt || !expected) return false;
    const recomputed = await hashPasswordPBKDF2(password, salt, iterations);
    const recomputedHash = recomputed.split("$")[3];
    return constantTimeEqual(recomputedHash, expected);
  }

  // Fallback kompatibilitas data dummy awal sebelum dimigrasi ke PBKDF2
  return constantTimeEqual(password, storedHash);
}

// ============================================================================
// AES-256-GCM Encryption / Decryption
// ============================================================================
async function deriveAesKey(keyMaterial = SIM_AES_KEY_MATERIAL) {
  const digest = await sha256Bytes(keyMaterial);
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
}

export function isEncryptedValue(value) {
  return typeof value === "string" && value.startsWith(ENCRYPTED_PREFIX);
}

export async function encryptAESGCM(plaintext, keyMaterial = SIM_AES_KEY_MATERIAL) {
  if (plaintext === null || plaintext === undefined || plaintext === "") return plaintext;
  const str = String(plaintext);
  if (isEncryptedValue(str)) return str;

  const key = await deriveAesKey(keyMaterial);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);

  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    textEncoder.encode(str)
  );
  const ivB64 = bytesToBase64(iv);
  const cipherB64 = bytesToBase64(new Uint8Array(cipherBuffer));
  return `${ENCRYPTED_PREFIX}${ivB64}:${cipherB64}`;
}

export async function decryptAESGCM(payload, keyMaterial = SIM_AES_KEY_MATERIAL) {
  if (!isEncryptedValue(payload)) return payload;
  try {
    const raw = payload.slice(ENCRYPTED_PREFIX.length);
    const [ivB64, cipherB64] = raw.split(":");
    if (!ivB64 || !cipherB64) return "";
    const key = await deriveAesKey(keyMaterial);
    const plainBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(ivB64) },
      key,
      base64ToBytes(cipherB64)
    );
    return textDecoder.decode(plainBuffer);
  } catch {
    return "[DECRYPTION_FAILED]";
  }
}

// ============================================================================
// JWT HS256 (HMAC-SHA256) untuk OAuth 2.0 & OIDC
// ============================================================================
async function getHmacKey(secret = SIM_JWT_SECRET) {
  return crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signJWT(payload, secret = SIM_JWT_SECRET, expiresInSeconds = 3600) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "HS256", typ: "JWT" };
  const body = {
    iat: now,
    exp: now + expiresInSeconds,
    ...payload,
  };
  const encodedHeader = stringToBase64Url(JSON.stringify(header));
  const encodedBody = stringToBase64Url(JSON.stringify(body));
  const signingInput = `${encodedHeader}.${encodedBody}`;

  const key = await getHmacKey(secret);
  const sigBuffer = await crypto.subtle.sign("HMAC", key, textEncoder.encode(signingInput));
  const signature = bytesToBase64Url(new Uint8Array(sigBuffer));
  return `${signingInput}.${signature}`;
}

export async function verifyJWT(token, secret = SIM_JWT_SECRET) {
  if (!token || typeof token !== "string") {
    return { valid: false, reason: "Token tidak ditemukan." };
  }
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { valid: false, reason: "Format JWT tidak valid." };
  }
  const [encodedHeader, encodedBody, encodedSig] = parts;
  try {
    const header = JSON.parse(base64UrlToString(encodedHeader));
    const payload = JSON.parse(base64UrlToString(encodedBody));
    if (header.alg !== "HS256") {
      return { valid: false, reason: "Algoritma JWT tidak didukung." };
    }

    const key = await getHmacKey(secret);
    const sigValid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlToBytes(encodedSig),
      textEncoder.encode(`${encodedHeader}.${encodedBody}`)
    );
    if (!sigValid) {
      return { valid: false, reason: "Signature HMAC-SHA256 tidak valid (token telah dimodifikasi)." };
    }

    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && now >= payload.exp) {
      return { valid: false, reason: "Token sudah kedaluwarsa (expired)." };
    }

    return { valid: true, header, payload };
  } catch {
    return { valid: false, reason: "Gagal mem-parsing JWT." };
  }
}

export function decodeJWTUnsafe(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    return {
      header: JSON.parse(base64UrlToString(parts[0])),
      payload: JSON.parse(base64UrlToString(parts[1])),
      signature: parts[2],
    };
  } catch {
    return null;
  }
}

// ============================================================================
// PKCE (Proof Key for Code Exchange - RFC 7636)
// ============================================================================
export async function generatePKCE() {
  const codeVerifier = generateRandomString(32);
  const challengeBytes = await sha256Bytes(codeVerifier);
  const codeChallenge = bytesToBase64Url(challengeBytes);
  return {
    codeVerifier,
    codeChallenge,
    codeChallengeMethod: "S256",
  };
}

export function maskSensitive(value, visibleEnd = 4) {
  if (!value) return "-";
  const str = String(value);
  if (str.length <= visibleEnd) return "*".repeat(str.length);
  return `${"*".repeat(Math.max(4, str.length - visibleEnd))}${str.slice(-visibleEnd)}`;
}
