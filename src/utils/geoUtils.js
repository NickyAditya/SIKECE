/**
 * Utilitas Geolocation & Geofencing (Rumus Haversine) untuk SIKECE.
 * Titik pusat default: MA Sirnamiskin Bandung (-6.949792172157602, 107.58710461473395)
 * Radius default: 400 meter.
 */

export const MA_SIRNAMISKIN_COORDS = {
  lat: -6.949792172157602,
  lng: 107.58710461473395,
};

export const DEFAULT_GEOFENCE = {
  schoolLat: MA_SIRNAMISKIN_COORDS.lat,
  schoolLng: MA_SIRNAMISKIN_COORDS.lng,
  geofenceRadiusMeters: 400,
  enforceGeofenceForGuru: true,
};

const EARTH_RADIUS_METERS = 6371000;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Menghitung jarak antara dua koordinat GPS dalam meter menggunakan Rumus Haversine.
 */
export function calculateDistanceMeters(lat1, lng1, lat2, lng2) {
  const aLat = Number(lat1);
  const aLng = Number(lng1);
  const bLat = Number(lat2);
  const bLng = Number(lng2);
  if ([aLat, aLng, bLat, bLng].some((v) => Number.isNaN(v))) {
    return null;
  }

  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const a =
    sinLat * sinLat +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * Memformat jarak meter menjadi teks ramah pengguna (mis. "125 m" atau "1,42 km").
 */
export function formatDistance(meters) {
  if (meters === null || meters === undefined || Number.isNaN(Number(meters))) {
    return "—";
  }
  const m = Math.round(Number(meters));
  if (m >= 1000) {
    return `${(m / 1000).toFixed(2).replace(".", ",")} km`;
  }
  return `${m} m`;
}

/**
 * Mengevaluasi apakah koordinat pengguna berada di dalam radius geofence sekolah.
 */
export function evaluateGeofence(coords, settings = {}) {
  const schoolLat = Number(settings?.schoolLat ?? DEFAULT_GEOFENCE.schoolLat);
  const schoolLng = Number(settings?.schoolLng ?? DEFAULT_GEOFENCE.schoolLng);
  const radiusMeters = Math.max(
    10,
    Number(settings?.geofenceRadiusMeters ?? DEFAULT_GEOFENCE.geofenceRadiusMeters) || 400
  );
  const enforceGeofenceForGuru =
    settings?.enforceGeofenceForGuru !== undefined
      ? Boolean(settings.enforceGeofenceForGuru)
      : DEFAULT_GEOFENCE.enforceGeofenceForGuru;

  if (!coords || coords.lat === undefined || coords.lng === undefined) {
    return {
      withinGeofence: false,
      distanceMeters: null,
      radiusMeters,
      schoolLat,
      schoolLng,
      enforceGeofenceForGuru,
    };
  }

  const distanceMeters = calculateDistanceMeters(
    coords.lat,
    coords.lng,
    schoolLat,
    schoolLng
  );

  return {
    withinGeofence: distanceMeters !== null && distanceMeters <= radiusMeters,
    distanceMeters,
    radiusMeters,
    schoolLat,
    schoolLng,
    enforceGeofenceForGuru,
  };
}

/**
 * Membaca koordinat GPS browser menggunakan Geolocation API.
 */
export function getBrowserPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(
        new Error(
          "Browser ini tidak mendukung fitur GPS / Geolocation. Gunakan Chrome, Edge, atau Safari terbaru."
        )
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 0),
          timestamp: pos.timestamp || Date.now(),
        });
      },
      (err) => {
        let message = "Gagal mendapatkan lokasi GPS perangkat Anda.";
        if (err.code === err.PERMISSION_DENIED) {
          message =
            "Izin akses lokasi (GPS) ditolak browser. Aktifkan izin lokasi pada ikon gembok di bilah alamat browser.";
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          message =
            "Sinyal lokasi GPS tidak tersedia. Pastikan layanan lokasi (Location) perangkat aktif.";
        } else if (err.code === err.TIMEOUT) {
          message =
            "Waktu pengambilan lokasi GPS habis. Coba klik 'Perbarui Lokasi GPS' kembali.";
        }
        reject(new Error(message));
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 5000,
        ...options,
      }
    );
  });
}
