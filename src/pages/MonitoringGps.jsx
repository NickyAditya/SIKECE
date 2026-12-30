import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapPin,
  RefreshCw,
  Save,
  Crosshair,
  RotateCcw,
  Users,
  CheckCircle2,
  XCircle,
  Navigation,
  MousePointerClick,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import EmptyState from "../components/ui/EmptyState";
import { gpsApi, settingsApi } from "../services/api";
import { useToast } from "../context/ToastContext";
import {
  DEFAULT_GEOFENCE,
  formatDistance,
  getBrowserPosition,
} from "../utils/geoUtils";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createPinIcon(color, labelText = "") {
  const safeLabel = escapeHtml(labelText);
  return L.divIcon({
    className: "sikece-leaflet-pin",
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        ${
          safeLabel
            ? `<span style="background:#173528;color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:999px;margin-bottom:3px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.25);">${safeLabel}</span>`
            : ""
        }
        <svg width="30" height="38" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 5px rgba(0,0,0,0.3));">
          <path d="M15 0C6.716 0 0 6.716 0 15c0 10.5 15 23 15 23s15-12.5 15-23C30 6.716 23.284 0 15 0z" fill="${color}"/>
          <circle cx="15" cy="14" r="6" fill="#FFFFFF"/>
        </svg>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -34],
  });
}

const SCHOOL_ICON = createPinIcon("#173528", "MA Sirnamiskin");
const GURU_INSIDE_ICON = (name) => createPinIcon("#1F6B3D", name);
const GURU_OUTSIDE_ICON = (name) => createPinIcon("#DC2626", name);

export default function MonitoringGps() {
  const { showToast } = useToast();

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const schoolMarkerRef = useRef(null);
  const radiusCircleRef = useRef(null);
  const guruMarkersRef = useRef(new Map());
  const pickModeRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [locations, setLocations] = useState([]);

  // Form pengaturan geofence
  const [schoolLat, setSchoolLat] = useState(DEFAULT_GEOFENCE.schoolLat);
  const [schoolLng, setSchoolLng] = useState(DEFAULT_GEOFENCE.schoolLng);
  const [radiusMeters, setRadiusMeters] = useState(
    DEFAULT_GEOFENCE.geofenceRadiusMeters
  );
  const [enforceGeofence, setEnforceGeofence] = useState(
    DEFAULT_GEOFENCE.enforceGeofenceForGuru
  );
  const [pickOnMap, setPickOnMap] = useState(false);
  const [saving, setSaving] = useState(false);
  const [locatingAdmin, setLocatingAdmin] = useState(false);

  useEffect(() => {
    pickModeRef.current = pickOnMap;
    if (mapContainerRef.current) {
      mapContainerRef.current.style.cursor = pickOnMap ? "crosshair" : "";
    }
  }, [pickOnMap]);

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setRefreshing(true);
      try {
        const res = await gpsApi.getLocations();
        const geo = res?.geofence || DEFAULT_GEOFENCE;
        setLocations(Array.isArray(res?.locations) ? res.locations : []);
        if (!silent) {
          setSchoolLat(Number(geo.schoolLat));
          setSchoolLng(Number(geo.schoolLng));
          setRadiusMeters(Number(geo.geofenceRadiusMeters || 400));
          setEnforceGeofence(geo.enforceGeofenceForGuru !== false);
        }
      } catch (err) {
        if (!silent) {
          showToast({
            type: "error",
            title: "Gagal memuat lokasi GPS",
            message: err.message,
          });
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadData();
    const timer = setInterval(() => {
      loadData({ silent: true });
    }, 10000);
    return () => clearInterval(timer);
  }, [loadData]);

  // Inisialisasi peta Leaflet (OpenStreetMap gratis tanpa API Key)
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return undefined;

    const map = L.map(mapContainerRef.current, {
      center: [DEFAULT_GEOFENCE.schoolLat, DEFAULT_GEOFENCE.schoolLng],
      zoom: 16,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const schoolMarker = L.marker(
      [DEFAULT_GEOFENCE.schoolLat, DEFAULT_GEOFENCE.schoolLng],
      { icon: SCHOOL_ICON }
    )
      .addTo(map)
      .bindPopup(
        `<strong>Titik Pusat MA Sirnamiskin</strong><br/>Radius: ${DEFAULT_GEOFENCE.geofenceRadiusMeters} m`
      );

    const radiusCircle = L.circle(
      [DEFAULT_GEOFENCE.schoolLat, DEFAULT_GEOFENCE.schoolLng],
      {
        radius: DEFAULT_GEOFENCE.geofenceRadiusMeters,
        color: "#1F6B3D",
        fillColor: "#1F6B3D",
        fillOpacity: 0.16,
        weight: 2,
      }
    ).addTo(map);

    map.on("click", (e) => {
      if (!pickModeRef.current) return;
      const { lat, lng } = e.latlng;
      setSchoolLat(Number(lat.toFixed(6)));
      setSchoolLng(Number(lng.toFixed(6)));
      setPickOnMap(false);
      showToast({
        type: "info",
        title: "Titik Sekolah Dipilih",
        message: `Koordinat diperbarui ke ${lat.toFixed(6)}, ${lng.toFixed(6)}. Klik "Simpan Geofence" untuk menerapkan.`,
      });
    });

    mapRef.current = map;
    schoolMarkerRef.current = schoolMarker;
    radiusCircleRef.current = radiusCircle;

    // Pastikan ukuran peta dirender penuh
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      schoolMarkerRef.current = null;
      radiusCircleRef.current = null;
      guruMarkersRef.current.clear();
    };
  }, [showToast]);

  // Sinkronisasi marker sekolah & lingkaran radius saat koordinat/radius berubah
  useEffect(() => {
    const lat = Number(schoolLat);
    const lng = Number(schoolLng);
    const radius = Math.max(10, Number(radiusMeters) || 400);
    if (
      !mapRef.current ||
      !schoolMarkerRef.current ||
      !radiusCircleRef.current ||
      Number.isNaN(lat) ||
      Number.isNaN(lng)
    ) {
      return;
    }
    schoolMarkerRef.current
      .setLatLng([lat, lng])
      .setPopupContent(
        `<div style="font-size:12px;line-height:1.5;">
          <strong>Titik Pusat Sekolah (MA Sirnamiskin)</strong><br/>
          Lat/Lng: <code>${lat.toFixed(6)}, ${lng.toFixed(6)}</code><br/>
          Radius Geofence: <strong>${formatDistance(radius)}</strong>
        </div>`
      );
    radiusCircleRef.current.setLatLng([lat, lng]).setRadius(radius);
  }, [schoolLat, schoolLng, radiusMeters]);

  // Sinkronisasi marker/pin setiap Guru di peta
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const currentIds = new Set();
    locations.forEach((loc) => {
      if (loc.lat === undefined || loc.lng === undefined) return;
      const id = loc.userId || loc.username || loc.name;
      currentIds.add(id);

      const shortName = (loc.name || loc.username || "Guru").split(" ")[0];
      const icon = loc.withinGeofence
        ? GURU_INSIDE_ICON(shortName)
        : GURU_OUTSIDE_ICON(shortName);

      const statusBadge = loc.withinGeofence
        ? `<span style="color:#1F6B3D;font-weight:700;">Di Dalam Area Sekolah</span>`
        : `<span style="color:#DC2626;font-weight:700;">Di Luar Jangkauan (Scan Dikunci)</span>`;

      const classesText = Array.isArray(loc.assignedClasses)
        ? loc.assignedClasses.join(", ")
        : "-";

      const safeName = escapeHtml(loc.name || loc.username || "Guru");
      const safePosition = escapeHtml(loc.position || loc.role || "Guru");
      const safeClasses = escapeHtml(classesText);
      const safeUpdatedAt = escapeHtml(loc.updatedAt || "-");

      const popupHtml = `
        <div style="font-size:12px;line-height:1.55;min-width:210px;">
          <div style="font-weight:800;color:#173528;font-size:13px;">${safeName}</div>
          <div style="color:#475569;margin-bottom:4px;">${safePosition} · Kelas ${safeClasses}</div>
          <div>Status: ${statusBadge}</div>
          <div>Jarak dari sekolah: <strong>${escapeHtml(formatDistance(loc.distanceMeters))}</strong></div>
          <div>Koordinat: <code>${Number(loc.lat).toFixed(6)}, ${Number(loc.lng).toFixed(6)}</code></div>
          ${loc.accuracy ? `<div>Akurasi GPS: ±${Math.round(loc.accuracy)} m</div>` : ""}
          <div style="color:#64748b;font-size:11px;margin-top:4px;">Update terakhir: ${safeUpdatedAt}</div>
        </div>
      `;

      const existing = guruMarkersRef.current.get(id);
      if (existing) {
        existing.setLatLng([loc.lat, loc.lng]).setIcon(icon).setPopupContent(popupHtml);
      } else {
        const marker = L.marker([loc.lat, loc.lng], { icon })
          .addTo(map)
          .bindPopup(popupHtml);
        guruMarkersRef.current.set(id, marker);
      }
    });

    // Hapus marker guru yang sudah tidak ada di daftar
    guruMarkersRef.current.forEach((marker, id) => {
      if (!currentIds.has(id)) {
        map.removeLayer(marker);
        guruMarkersRef.current.delete(id);
      }
    });
  }, [locations]);

  const handleSaveGeofence = async (e) => {
    e.preventDefault();
    const lat = Number(schoolLat);
    const lng = Number(schoolLng);
    const radius = Math.max(10, Number(radiusMeters) || 400);

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      showToast({
        type: "warning",
        title: "Koordinat Tidak Valid",
        message: "Pastikan nilai latitude dan longitude berupa angka valid.",
      });
      return;
    }

    setSaving(true);
    try {
      const current = await settingsApi.getSettings();
      await settingsApi.updateSettings({
        ...current,
        schoolLat: lat,
        schoolLng: lng,
        geofenceRadiusMeters: radius,
        enforceGeofenceForGuru: enforceGeofence,
      });
      showToast({
        type: "success",
        title: "Geofence Disimpan",
        message: `Titik pusat diperbarui (${lat.toFixed(6)}, ${lng.toFixed(6)}) dengan radius ${formatDistance(radius)}.`,
      });
      await loadData({ silent: true });
      if (mapRef.current) {
        mapRef.current.setView([lat, lng], 16, { animate: true });
      }
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal menyimpan geofence",
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUseMyLocation = async () => {
    setLocatingAdmin(true);
    try {
      const pos = await getBrowserPosition();
      setSchoolLat(Number(pos.lat.toFixed(6)));
      setSchoolLng(Number(pos.lng.toFixed(6)));
      if (mapRef.current) {
        mapRef.current.setView([pos.lat, pos.lng], 16, { animate: true });
      }
      showToast({
        type: "info",
        title: "Lokasi Perangkat Diambil",
        message: `Koordinat diset ke posisi Anda (${pos.lat.toFixed(6)}, ${pos.lng.toFixed(6)}). Jangan lupa klik Simpan.`,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal membaca lokasi",
        message: err.message,
      });
    } finally {
      setLocatingAdmin(false);
    }
  };

  const handleResetDefault = () => {
    setSchoolLat(DEFAULT_GEOFENCE.schoolLat);
    setSchoolLng(DEFAULT_GEOFENCE.schoolLng);
    setRadiusMeters(DEFAULT_GEOFENCE.geofenceRadiusMeters);
    setEnforceGeofence(true);
    if (mapRef.current) {
      mapRef.current.setView(
        [DEFAULT_GEOFENCE.schoolLat, DEFAULT_GEOFENCE.schoolLng],
        16,
        { animate: true }
      );
    }
    showToast({
      type: "info",
      title: "Koordinat Direset",
      message: "Dikembalikan ke titik pusat MA Sirnamiskin (radius 400 m). Klik Simpan untuk menerapkan.",
    });
  };

  const focusOnGuru = (loc) => {
    const id = loc.userId || loc.username || loc.name;
    const marker = guruMarkersRef.current.get(id);
    if (mapRef.current && loc.lat !== undefined && loc.lng !== undefined) {
      mapRef.current.setView([loc.lat, loc.lng], 17, { animate: true });
      if (marker) marker.openPopup();
    }
  };

  const insideCount = useMemo(
    () => locations.filter((l) => l.withinGeofence).length,
    [locations]
  );
  const outsideCount = useMemo(
    () => locations.filter((l) => !l.withinGeofence).length,
    [locations]
  );

  return (
    <Layout footerNote="SIKECE · Monitoring GPS Geofencing Guru (Leaflet & OpenStreetMap)">
      <PageHeader
        title="Monitoring GPS Guru"
        description="Pantau lokasi real-time akun Guru saat login, kelola titik pusat sekolah MA Sirnamiskin, dan atur radius geofence untuk fitur Scan Presensi."
        breadcrumbs={[
          { label: "SIKECE Admin", to: "/dashboard" },
          { label: "Monitoring GPS Guru" },
        ]}
        actions={
          <button
            type="button"
            disabled={refreshing}
            onClick={() => loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-sm font-semibold text-brand-dark shadow-sm transition-colors hover:bg-brand-surface disabled:opacity-60"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
            Muat Ulang
          </button>
        }
      />

      {/* Ringkasan Statistik GPS */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-brand-dark/60">Radius Geofence</p>
          <p className="mt-1 text-2xl font-extrabold text-brand-dark">
            {formatDistance(radiusMeters)}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-brand-dark/55">
            {Number(schoolLat).toFixed(5)}, {Number(schoolLng).toFixed(5)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-brand-dark/60">Total Guru Terpantau</p>
          <p className="mt-1 text-2xl font-extrabold text-brand-dark">
            {locations.length}
          </p>
          <p className="mt-0.5 text-[11px] text-brand-dark/55">
            Auto-refresh setiap 10 detik
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200/80 bg-brand-light/40 p-4 shadow-sm">
          <p className="text-xs font-semibold text-brand">Di Dalam Area (Scan Aktif)</p>
          <p className="mt-1 text-2xl font-extrabold text-brand-dark">
            {insideCount}
          </p>
          <p className="mt-0.5 text-[11px] text-brand-dark/65">Pin hijau pada peta</p>
        </div>

        <div className="rounded-xl border border-red-200/80 bg-red-50/70 p-4 shadow-sm">
          <p className="text-xs font-semibold text-red-700">Di Luar Jangkauan (Terkunci)</p>
          <p className="mt-1 text-2xl font-extrabold text-red-800">
            {outsideCount}
          </p>
          <p className="mt-0.5 text-[11px] text-red-700/80">Pin merah pada peta</p>
        </div>
      </div>

      {/* Peta Leaflet + Panel Pengaturan Geofence */}
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.65fr_1fr]">
        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-brand" />
              <h2 className="text-base font-bold text-brand-dark">
                Peta Lokasi Guru & Radius Sekolah
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-brand-dark/70">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-brand-dark" /> Sekolah
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-brand" /> Dalam Radius
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-red-600" /> Luar Radius
              </span>
            </div>
          </div>

          {pickOnMap && (
            <div className="border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs font-semibold text-amber-900">
              Mode Pilih Titik Aktif: Klik lokasi mana saja di peta untuk memindahkan titik pusat sekolah.
            </div>
          )}

          <div
            ref={mapContainerRef}
            className="h-[440px] w-full bg-slate-100"
          />
        </div>

        {/* Form Pengaturan Geofence Admin */}
        <form
          onSubmit={handleSaveGeofence}
          className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
        >
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-brand-dark">
                Pengaturan Titik & Radius Sekolah
              </h2>
              <p className="mt-0.5 text-xs text-brand-dark/60">
                Ubah titik pusat sekolah lewat klik peta atau input koordinat manual.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-dark">
                  Latitude Sekolah
                </label>
                <input
                  type="number"
                  step="any"
                  value={schoolLat}
                  onChange={(e) => setSchoolLat(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-brand-dark outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-dark">
                  Longitude Sekolah
                </label>
                <input
                  type="number"
                  step="any"
                  value={schoolLng}
                  onChange={(e) => setSchoolLng(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-brand-dark outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-brand-dark">
                  Radius Geofence (Meter)
                </label>
                <input
                  type="number"
                  min={10}
                  max={50000}
                  value={radiusMeters}
                  onChange={(e) => setRadiusMeters(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-brand-dark outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200/80 bg-brand-surface/50 p-3 text-xs text-brand-dark">
              <input
                type="checkbox"
                checked={enforceGeofence}
                onChange={(e) => setEnforceGeofence(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand"
              />
              <span>
                <strong>Kunci Scan Presensi Guru di Luar Radius</strong>
                <span className="mt-0.5 block text-[11px] text-brand-dark/65">
                  Jika aktif, Guru tetap bisa login namun fitur kamera & scan dikunci saat berada di luar radius sekolah.
                </span>
              </span>
            </label>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <button
                type="button"
                onClick={() => setPickOnMap((v) => !v)}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  pickOnMap
                    ? "border-amber-400 bg-amber-100 text-amber-900"
                    : "border-slate-200 bg-white text-brand-dark hover:bg-brand-surface"
                }`}
              >
                <MousePointerClick size={15} />
                {pickOnMap ? "Batalkan Mode Klik Peta" : "Klik Peta untuk Ubah Titik"}
              </button>

              <button
                type="button"
                disabled={locatingAdmin}
                onClick={handleUseMyLocation}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-brand-dark transition-colors hover:bg-brand-surface disabled:opacity-60"
              >
                <Crosshair size={15} className="text-brand" />
                {locatingAdmin ? "Membaca GPS..." : "Gunakan Lokasi Saya Saat Ini"}
              </button>

              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-brand-dark/80 transition-colors hover:bg-brand-surface"
              >
                <RotateCcw size={14} />
                Reset Titik MA Sirnamiskin (400 m)
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark disabled:opacity-60"
          >
            <Save size={16} />
            {saving ? "Menyimpan..." : "Simpan Pengaturan Geofence"}
          </button>
        </form>
      </div>

      {/* Tabel Lokasi Guru Terpantau */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-brand-dark">
              Daftar Keberadaan Guru Saat Login
            </h2>
            <p className="text-xs text-brand-dark/60">
              Klik tombol &quot;Lihat di Peta&quot; untuk memfokuskan pin lokasi Guru.
            </p>
          </div>
          <span className="rounded-full bg-brand-surface px-3 py-1 text-xs font-bold text-brand-dark">
            {locations.length} akun
          </span>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-brand-dark/60">
            Memuat data lokasi Guru...
          </p>
        ) : locations.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Belum ada Guru yang check-in GPS"
            description="Saat akun Guru login dan mengizinkan akses lokasi pada browser, posisinya akan otomatis tampil di peta dan tabel ini."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-brand-dark/60">
                  <th className="py-2.5 pr-3 font-semibold">Guru & Kelas</th>
                  <th className="py-2.5 pr-3 font-semibold">Status Geofence</th>
                  <th className="py-2.5 pr-3 font-semibold">Jarak</th>
                  <th className="py-2.5 pr-3 font-semibold">Koordinat (Lat, Lng)</th>
                  <th className="py-2.5 pr-3 font-semibold">Update Terakhir</th>
                  <th className="py-2.5 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {locations.map((loc) => (
                  <tr key={loc.userId || loc.username}>
                    <td className="py-3 pr-3">
                      <p className="font-bold text-brand-dark">{loc.name}</p>
                      <p className="text-[11px] text-brand-dark/60">
                        {loc.position || loc.role} · Kelas{" "}
                        {Array.isArray(loc.assignedClasses) && loc.assignedClasses.length > 0
                          ? loc.assignedClasses.join(", ")
                          : "-"}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      {loc.withinGeofence ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-0.5 text-[11px] font-bold text-brand-dark">
                          <CheckCircle2 size={12} /> Dalam Area
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                          <XCircle size={12} /> Luar Jangkauan
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-brand-dark">
                      {formatDistance(loc.distanceMeters)}
                    </td>
                    <td className="py-3 pr-3 font-mono text-[11px] text-brand-dark/75">
                      {Number(loc.lat).toFixed(6)}, {Number(loc.lng).toFixed(6)}
                      {loc.accuracy ? (
                        <span className="ml-1 text-brand-dark/50">
                          (±{Math.round(loc.accuracy)}m)
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap text-brand-dark/70">
                      {loc.updatedAt || "-"}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => focusOnGuru(loc)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-brand-dark hover:bg-brand-surface"
                      >
                        <Navigation size={12} className="text-brand" />
                        Lihat di Peta
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
