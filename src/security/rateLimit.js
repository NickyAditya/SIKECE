/**
 * Rate Limiter autentikasi (Mitigasi STRIDE D-01 & S-01: Brute Force).
 * Maksimal 5 percobaan gagal dalam jendela 5 menit -> lockout 60 detik.
 */

const RATE_LIMIT_KEY = "sikece_login_rate_limit_v1";
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 60 * 1000;

function readState() {
  try {
    const raw = sessionStorage.getItem(RATE_LIMIT_KEY);
    return raw ? JSON.parse(raw) : { attempts: 0, lockedUntil: 0 };
  } catch {
    return { attempts: 0, lockedUntil: 0 };
  }
}

function writeState(state) {
  try {
    sessionStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(state));
  } catch {
    // ignore storage error
  }
}

export function checkLoginRateLimit() {
  const state = readState();
  const now = Date.now();
  if (state.lockedUntil && now < state.lockedUntil) {
    const remainingSec = Math.ceil((state.lockedUntil - now) / 1000);
    return {
      blocked: true,
      remainingSec,
      attempts: state.attempts,
      message: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${remainingSec} detik.`,
    };
  }
  if (state.lockedUntil && now >= state.lockedUntil) {
    writeState({ attempts: 0, lockedUntil: 0 });
    return { blocked: false, remainingSec: 0, attempts: 0, message: "" };
  }
  return {
    blocked: false,
    remainingSec: 0,
    attempts: state.attempts || 0,
    message: "",
  };
}

export function recordLoginFailure() {
  const state = readState();
  const nextAttempts = (state.attempts || 0) + 1;
  if (nextAttempts >= MAX_ATTEMPTS) {
    const lockedUntil = Date.now() + LOCKOUT_MS;
    writeState({ attempts: nextAttempts, lockedUntil });
    return {
      locked: true,
      remainingSec: Math.ceil(LOCKOUT_MS / 1000),
      attempts: nextAttempts,
    };
  }
  writeState({ attempts: nextAttempts, lockedUntil: 0 });
  return {
    locked: false,
    remainingAttempts: MAX_ATTEMPTS - nextAttempts,
    attempts: nextAttempts,
  };
}

export function resetLoginRateLimit() {
  writeState({ attempts: 0, lockedUntil: 0 });
}
