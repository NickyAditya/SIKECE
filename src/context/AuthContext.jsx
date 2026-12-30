import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  authApi,
  clearStoredSession,
  getStoredAuthMethod,
  getStoredIdToken,
  getStoredToken,
  getStoredUser,
  gpsApi,
  registerUnauthorizedHandler,
  setStoredSession,
} from "../services/api";
import { evaluateAccess } from "../security/accessControl";
import { revokeTokenSession } from "../security/oidcProvider";
import { getBrowserPosition } from "../utils/geoUtils";
import { useToast } from "./ToastContext";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { showToast } = useToast();
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [idToken, setIdToken] = useState(() => getStoredIdToken());
  const [authMethod, setAuthMethod] = useState(() => getStoredAuthMethod());
  const [loading, setLoading] = useState(Boolean(getStoredToken()));
  const [gpsState, setGpsState] = useState({
    coords: null,
    accuracy: null,
    error: null,
    loading: false,
    lastUpdated: null,
  });

  const refreshGpsPosition = useCallback(async (targetUserOverride = null) => {
    const activeUser = targetUserOverride || getStoredUser();
    if (!activeUser || activeUser.role !== "Guru") return null;

    setGpsState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const pos = await getBrowserPosition();
      const coords = { lat: pos.lat, lng: pos.lng };
      setGpsState({
        coords,
        accuracy: pos.accuracy,
        error: null,
        loading: false,
        lastUpdated: new Date().toISOString(),
      });
      // Kirim check-in lokasi guru ke backend agar terpantau Admin di peta Leaflet
      await gpsApi
        .checkIn({
          userId: activeUser.id,
          username: activeUser.username || "",
          name: activeUser.name,
          role: activeUser.role,
          position: activeUser.position || activeUser.role,
          assignedClasses: Array.isArray(activeUser.assignedClasses)
            ? activeUser.assignedClasses
            : [],
          lat: pos.lat,
          lng: pos.lng,
          accuracy: pos.accuracy,
        })
        .catch(() => {});
      return pos;
    } catch (err) {
      setGpsState((prev) => ({
        ...prev,
        loading: false,
        error: err.message || "Gagal mengambil koordinat GPS.",
      }));
      return null;
    }
  }, []);

  const logout = useCallback(
    (reason) => {
      const currentToken = getStoredToken();
      const currentUser = getStoredUser();
      if (currentToken) {
        revokeTokenSession(currentToken, currentUser).catch(() => {});
      }
      clearStoredSession();
      setUser(null);
      setToken(null);
      setIdToken(null);
      setAuthMethod("local_jwt");
      if (reason) {
        showToast({
          type: "warning",
          title: "Sesi Berakhir",
          message: reason,
        });
      }
    },
    [showToast]
  );

  useEffect(() => {
    registerUnauthorizedHandler((msg) => {
      logout(msg);
    });
  }, [logout]);

  useEffect(() => {
    let active = true;
    async function verifySession() {
      const existingToken = getStoredToken();
      if (!existingToken) {
        if (active) setLoading(false);
        return;
      }
      try {
        const me = await authApi.getMe();
        if (active) {
          setUser(me);
          setToken(existingToken);
          setIdToken(getStoredIdToken());
          setAuthMethod(getStoredAuthMethod());
        }
      } catch {
        if (active) {
          clearStoredSession();
          setUser(null);
          setToken(null);
          setIdToken(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    verifySession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await authApi.login(credentials);
    setToken(res.token);
    setIdToken(null);
    setAuthMethod(res.authMethod || "local_jwt");
    setUser(res.user);
    return res;
  }, []);

  const completeOidcLogin = useCallback((tokenResponse) => {
    setStoredSession(tokenResponse.accessToken, tokenResponse.user, {
      idToken: tokenResponse.idToken,
      authMethod: "oauth2_oidc_pkce",
    });
    setToken(tokenResponse.accessToken);
    setIdToken(tokenResponse.idToken);
    setAuthMethod("oauth2_oidc_pkce");
    setUser(tokenResponse.user);
  }, []);

  const updateUserState = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  const can = useCallback(
    (action, resource = {}, env = {}) => evaluateAccess(user, action, resource, env),
    [user]
  );

  useEffect(() => {
    if (!token || !user || user.role !== "Guru") return undefined;
    refreshGpsPosition(user);
    const intervalId = setInterval(() => {
      refreshGpsPosition(user);
    }, 30000);
    return () => clearInterval(intervalId);
  }, [token, user, refreshGpsPosition]);

  const value = {
    user,
    token,
    idToken,
    authMethod,
    loading,
    isAuthenticated: Boolean(token && user),
    gpsState,
    refreshGpsPosition,
    login,
    completeOidcLogin,
    logout,
    updateUserState,
    can,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider.");
  }
  return ctx;
}

/**
 * Pembungkus rute terproteksi dengan dukungan validasi role.
 */
export function ProtectedRoute({ children, allowedRoles = null }) {
  const { isAuthenticated, loading, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-surface">
        <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-8 py-6 shadow-sm">
          <span className="h-7 w-7 animate-spin rounded-full border-2 border-brand-light border-t-brand" />
          <p className="text-sm font-medium text-brand-dark/70">Memverifikasi sesi admin...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}
