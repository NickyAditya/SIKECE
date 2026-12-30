/**
 * Simulasi OAuth 2.0 Authorization Server + OpenID Connect (OIDC) Provider
 * menggunakan Authorization Code Flow with PKCE (S256).
 */

import { initialUsers } from "../data/dummyData";
import { isSupabaseConfigured, supabase } from "../services/supabaseClient";
import { resolveUserAttributes } from "./accessControl";
import { appendAuditEvent } from "./auditTrail";
import {
  bytesToBase64Url,
  decodeJWTUnsafe,
  generatePKCE,
  generateRandomString,
  hashPasswordPBKDF2,
  sha256Bytes,
  signJWT,
  SIM_JWT_SECRET,
  verifyJWT,
  verifyPasswordPBKDF2,
} from "./crypto";
import {
  checkLoginRateLimit,
  recordLoginFailure,
  resetLoginRateLimit,
} from "./rateLimit";

const PKCE_TX_KEY = "sikece_oidc_pkce_tx_v1";
const AUTH_CODES_KEY = "sikece_oidc_auth_codes_v1";
const REVOKED_JTI_KEY = "sikece_oidc_revoked_jti_v1";
const USERS_STORAGE_KEY = "sikece_live_v2_users";

export const OIDC_CONFIG = {
  issuer: "https://idp.sikece.masirnamiskin.sch.id",
  clientId: "sikece-dashboard-spa",
  redirectPath: "/oauth/callback",
  defaultScope: "openid profile email role",
  authorizationEndpoint: "/oauth/authorize",
  tokenEndpoint: "/oauth/token (simulated)",
  userinfoEndpoint: "/oauth/userinfo (simulated)",
};

function mapDbUserRow(row) {
  return {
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
  };
}

function readUsers() {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((u) => u.role === "Admin" || u.role === "Guru");
      }
    }
  } catch {
    // ignore parse error
  }
  return initialUsers;
}

async function readUsersAsync() {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase.from("users").select("*");
      if (!error && Array.isArray(data) && data.length > 0) {
        return data
          .map(mapDbUserRow)
          .filter((u) => u.role === "Admin" || u.role === "Guru");
      }
    } catch {
      // fallback ke localStorage
    }
  }
  return readUsers();
}

function readAuthCodes() {
  try {
    const raw = sessionStorage.getItem(AUTH_CODES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeAuthCodes(map) {
  sessionStorage.setItem(AUTH_CODES_KEY, JSON.stringify(map));
}

function readRevokedJtis() {
  try {
    const raw = localStorage.getItem(REVOKED_JTI_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function isTokenRevoked(jti) {
  if (!jti) return false;
  return readRevokedJtis().includes(jti);
}

/**
 * Langkah 1 OAuth 2.0 + OIDC PKCE:
 * Membuat code_verifier, code_challenge (S256), state, dan nonce, lalu membangun URL /oauth/authorize.
 */
export async function startOAuthLogin(fromPath = "/dashboard") {
  const { codeVerifier, codeChallenge, codeChallengeMethod } = await generatePKCE();
  const state = generateRandomString(18);
  const nonce = generateRandomString(18);

  const tx = {
    state,
    nonce,
    codeVerifier,
    codeChallenge,
    codeChallengeMethod,
    clientId: OIDC_CONFIG.clientId,
    redirectUri: `${window.location.origin}${OIDC_CONFIG.redirectPath}`,
    scope: OIDC_CONFIG.defaultScope,
    fromPath,
    createdAt: Date.now(),
  };

  sessionStorage.setItem(PKCE_TX_KEY, JSON.stringify(tx));

  const params = new URLSearchParams({
    response_type: "code",
    client_id: tx.clientId,
    redirect_uri: tx.redirectUri,
    scope: tx.scope,
    state: tx.state,
    nonce: tx.nonce,
    code_challenge: tx.codeChallenge,
    code_challenge_method: tx.codeChallengeMethod,
  });

  return `${OIDC_CONFIG.authorizationEndpoint}?${params.toString()}`;
}

export function getPendingPKCETransaction() {
  try {
    const raw = sessionStorage.getItem(PKCE_TX_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Langkah 2 (IdP Authentication + Consent):
 * Memvalidasi kredensial di SIKECE IdP dan menerbitkan Authorization Code berumur 60 detik (single-use).
 */
export async function authenticateAndIssueAuthCode({
  identifier,
  password,
  clientId,
  redirectUri,
  scope,
  state,
  nonce,
  codeChallenge,
  codeChallengeMethod,
}) {
  const rate = checkLoginRateLimit();
  if (rate.blocked) {
    throw new Error(rate.message);
  }

  if (clientId !== OIDC_CONFIG.clientId) {
    throw new Error("OAuth Error: client_id tidak terdaftar.");
  }
  if (!state || !nonce || !codeChallenge || codeChallengeMethod !== "S256") {
    throw new Error("OAuth Error: Parameter PKCE (code_challenge S256), state, atau nonce wajib valid.");
  }

  const users = await readUsersAsync();
  const key = (identifier || "").trim().toLowerCase();
  const found = users.find(
    (u) =>
      u.username.toLowerCase() === key ||
      (u.nip && u.nip.toLowerCase() === key) ||
      (u.email && u.email.toLowerCase() === key)
  );

  if (!found || !(await verifyPasswordPBKDF2(password, found.passwordHash))) {
    const fail = recordLoginFailure();
    await appendAuditEvent({
      action: "OIDC Login Gagal",
      resource: "oauth2:authorize",
      decision: "DENY",
      severity: fail.locked ? "CRITICAL" : "WARN",
      detail: `Percobaan login IdP gagal untuk identifier "${identifier}" (${
        fail.locked
          ? "Akun terkunci 60 detik karena brute force"
          : `sisa percobaan ${fail.remainingAttempts}`
      }).`,
    });
    throw new Error(
      fail.locked
        ? `Terlalu banyak percobaan gagal. Terkunci selama ${fail.remainingSec} detik.`
        : "Kredensial OIDC tidak valid."
    );
  }

  if (found.active === false) {
    throw new Error("Akun sedang dinonaktifkan oleh Admin TU.");
  }

  // Migrasi otomatis password plaintext menjadi PBKDF2-SHA256 di DB/localStorage saat login pertama
  if (!String(found.passwordHash).startsWith("pbkdf2$")) {
    const newHash = await hashPasswordPBKDF2(password);
    if (isSupabaseConfigured()) {
      try {
        await supabase
          .from("users")
          .update({ password_hash: newHash, updated_at: new Date().toISOString() })
          .eq("id", found.id);
      } catch {
        // ignore migration error
      }
    }
    const localUsers = readUsers();
    localStorage.setItem(
      USERS_STORAGE_KEY,
      JSON.stringify(localUsers.map((u) => (u.id === found.id ? { ...u, passwordHash: newHash } : u)))
    );
  }

  resetLoginRateLimit();

  const code = `ac_${generateRandomString(20)}`;
  const authCodes = readAuthCodes();
  authCodes[code] = {
    code,
    userId: found.id,
    clientId,
    redirectUri,
    scope,
    state,
    nonce,
    codeChallenge,
    codeChallengeMethod,
    used: false,
    expiresAt: Date.now() + 60 * 1000, // 60 detik TTL
  };
  writeAuthCodes(authCodes);

  await appendAuditEvent({
    action: "OAuth 2.0 Authorization Code Terbit",
    resource: "oauth2:authorize",
    decision: "ALLOW",
    severity: "INFO",
    actorOverride: found,
    detail: `${found.name} menyetujui scope (${scope}) via PKCE S256.`,
  });

  return { code, state };
}

/**
 * Langkah 3 (Token Exchange):
 * Menukar Authorization Code + code_verifier dengan access_token (JWT), id_token (OIDC JWT), dan refresh_token.
 */
export async function exchangeCodeForTokens({ code, state }) {
  const tx = getPendingPKCETransaction();
  if (!tx) {
    throw new Error("Transaksi PKCE tidak ditemukan atau sudah kedaluwarsa di sessionStorage.");
  }
  if (!state || state !== tx.state) {
    await appendAuditEvent({
      action: "OAuth2 State Mismatch (CSRF Suspect)",
      resource: "oauth2:callback",
      decision: "DENY",
      severity: "CRITICAL",
      detail: `State callback tidak cocok! Expected=${tx.state.slice(0, 8)}..., Received=${String(state || "").slice(0, 8)}...`,
    });
    throw new Error("Validasi parameter state gagal (potensi serangan CSRF).");
  }

  const authCodes = readAuthCodes();
  const record = authCodes[code];
  if (!record) {
    throw new Error("Authorization code tidak ditemukan.");
  }
  if (record.used) {
    await appendAuditEvent({
      action: "OAuth2 Replay Code Attempt",
      resource: "oauth2:token",
      decision: "DENY",
      severity: "CRITICAL",
      detail: "Percobaan penggunaan ulang authorization code yang sudah ditukar.",
    });
    throw new Error("Authorization code sudah pernah digunakan (single-use violated).");
  }
  if (Date.now() > record.expiresAt) {
    throw new Error("Authorization code telah kedaluwarsa (> 60 detik).");
  }

  // Verifikasi PKCE S256: BASE64URL(SHA256(code_verifier)) === code_challenge
  const verifierHash = await sha256Bytes(tx.codeVerifier);
  const computedChallenge = bytesToBase64Url(verifierHash);
  if (computedChallenge !== record.codeChallenge) {
    await appendAuditEvent({
      action: "PKCE Code Verifier Mismatch",
      resource: "oauth2:token",
      decision: "DENY",
      severity: "CRITICAL",
      detail: "SHA-256(code_verifier) tidak cocok dengan code_challenge.",
    });
    throw new Error("Verifikasi PKCE gagal (code_verifier tidak cocok).");
  }

  // Tandai code telah terpakai
  authCodes[code] = { ...record, used: true };
  writeAuthCodes(authCodes);
  sessionStorage.removeItem(PKCE_TX_KEY);

  const users = await readUsersAsync();
  const found = users.find((u) => u.id === record.userId);
  if (!found || found.active === false) {
    throw new Error("Pengguna tidak ditemukan atau tidak aktif.");
  }

  const { passwordHash, ...safeUser } = found;
  const attrs = resolveUserAttributes(safeUser);
  const accessJti = `jti-acc-${generateRandomString(10)}`;
  const idJti = `jti-id-${generateRandomString(10)}`;

  const accessToken = await signJWT(
    {
      iss: OIDC_CONFIG.issuer,
      sub: safeUser.id,
      aud: "sikece-api",
      jti: accessJti,
      scope: record.scope,
      role: safeUser.role,
      department: attrs.department,
      assigned_classes: attrs.assignedClasses,
      clearance_level: attrs.clearanceLevel,
      auth_method: "oauth2_oidc_pkce",
    },
    SIM_JWT_SECRET,
    3600
  );

  const idToken = await signJWT(
    {
      iss: OIDC_CONFIG.issuer,
      sub: safeUser.id,
      aud: record.clientId,
      jti: idJti,
      nonce: tx.nonce,
      name: safeUser.name,
      preferred_username: safeUser.username,
      email: safeUser.email,
      nip: safeUser.nip,
      role: safeUser.role,
      assigned_classes: attrs.assignedClasses,
      auth_time: Math.floor(Date.now() / 1000),
    },
    SIM_JWT_SECRET,
    3600
  );

  // Verifikasi nonce pada ID Token yang baru diterima
  const verifiedId = await verifyJWT(idToken, SIM_JWT_SECRET);
  if (!verifiedId.valid || verifiedId.payload.nonce !== tx.nonce) {
    throw new Error("Verifikasi OIDC ID Token atau nonce gagal.");
  }

  const refreshToken = `rt_${generateRandomString(24)}`;

  await appendAuditEvent({
    action: "Login SSO OIDC (PKCE) Berhasil",
    resource: "oauth2:token",
    decision: "ALLOW",
    severity: "INFO",
    actorOverride: safeUser,
    detail: `${safeUser.name} (${safeUser.role}) memperoleh access_token & id_token OIDC via PKCE S256.`,
    metadata: { jti: accessJti, scope: record.scope },
  });

  return {
    tokenType: "Bearer",
    expiresIn: 3600,
    accessToken,
    idToken,
    refreshToken,
    scope: record.scope,
    user: { ...safeUser, ...attrs },
    fromPath: tx.fromPath || "/dashboard",
  };
}

export async function getUserInfoFromToken(accessToken) {
  const verified = await verifyJWT(accessToken, SIM_JWT_SECRET);
  if (!verified.valid) {
    throw new Error(verified.reason);
  }
  if (isTokenRevoked(verified.payload.jti)) {
    throw new Error("Token telah dicabut (revoked).");
  }
  const users = await readUsersAsync();
  const user = users.find((u) => u.id === verified.payload.sub);
  if (!user) throw new Error("Subjek OIDC tidak ditemukan.");
  const { passwordHash, ...safeUser } = user;
  return {
    sub: safeUser.id,
    name: safeUser.name,
    preferred_username: safeUser.username,
    email: safeUser.email,
    role: safeUser.role,
    ...resolveUserAttributes(safeUser),
  };
}

export async function revokeTokenSession(accessToken, user = null) {
  const decoded = decodeJWTUnsafe(accessToken);
  const jti = decoded?.payload?.jti;
  if (jti) {
    const list = readRevokedJtis();
    if (!list.includes(jti)) {
      localStorage.setItem(REVOKED_JTI_KEY, JSON.stringify([jti, ...list].slice(0, 100)));
    }
    if (isSupabaseConfigured()) {
      try {
        await supabase.from("revoked_tokens").upsert({
          jti,
          revoked_by: user?.id || "anonymous",
          reason: "user_logout",
        });
      } catch {
        // ignore network error
      }
    }
  }
  await appendAuditEvent({
    action: "Logout / Token Revocation",
    resource: "auth:session",
    decision: "ALLOW",
    severity: "INFO",
    actorOverride: user,
    detail: `Sesi token ${jti || "(local)"} dicabut dan masuk blacklist.`,
  });
}
