import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  VideoOff,
  CheckCircle2,
  ShieldCheck,
  Maximize2,
  Minimize2,
  Lock,
  Volume2,
  VolumeX,
  ScanFace,
  AlertTriangle,
  ClipboardEdit,
  Sparkles,
  MapPin,
  RefreshCw,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import StatCards from "../components/StatCards";
import Avatar from "../components/Avatar";
import StatusBadge from "../components/StatusBadge";
import Modal from "../components/ui/Modal";
import { attendanceApi, classesApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getTodayISO, getCurrentTimeWIB } from "../utils/attendanceUtils";
import { evaluateGeofence, formatDistance } from "../utils/geoUtils";

const COOLDOWN_MS = 5000;

const STEPS = [
  { title: "Buka Kamera", desc: "Pilih kamera bawaan atau webcam USB." },
  { title: "Pindai Wajah Siswa", desc: "Posisikan wajah di dalam bingkai." },
  {
    title: "Verifikasi Otomatis",
    desc: "Kehadiran tercatat real-time beserta jam.",
  },
];

function playBeep(isLate = false) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isLate ? 520 : 880, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  } catch {
    // Web Audio API tidak tersedia / diblokir browser
  }
}

export default function ScanPresensi() {
  const { user, gpsState, refreshGpsPosition } = useAuth();
  const { showToast } = useToast();

  const isGuru = user?.role === "Guru";
  const initialSelectedClass =
    isGuru &&
    Array.isArray(user?.assignedClasses) &&
    user.assignedClasses.length > 0 &&
    !user.assignedClasses.includes("*")
      ? user.assignedClasses[0]
      : "Semua Kelas";

  // Data presensi & kelas
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(initialSelectedClass);
  const [todayData, setTodayData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Pipeline kamera browser
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const cooldownMapRef = useRef(new Map());

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [autoScan, setAutoScan] = useState(false);
  const [scanningNow, setScanningNow] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lastResult, setLastResult] = useState(null);

  // Mode Kiosk Fullscreen + PIN
  const [kioskMode, setKioskMode] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");

  // Fallback Catat Manual Darurat
  const [manualOpen, setManualOpen] = useState(false);
  const [manualNis, setManualNis] = useState("");
  const [manualStatus, setManualStatus] = useState("Tepat Waktu");
  const [manualNote, setManualNote] = useState("Kendala pencahayaan kamera");
  const [savingManual, setSavingManual] = useState(false);

  const loadToday = useCallback(async () => {
    try {
      const cls = await classesApi.getAll();
      let effectiveClass = selectedClass;
      if (isGuru && cls.length > 0) {
        const isValidAssigned = cls.some((c) => c.name === selectedClass);
        if (!isValidAssigned || selectedClass === "Semua Kelas") {
          effectiveClass = cls[0].name;
          setSelectedClass(effectiveClass);
        }
      }
      const td = await attendanceApi.getToday({ className: effectiveClass });
      setClasses(cls);
      setTodayData(td);
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal memuat data presensi",
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [isGuru, selectedClass, showToast]);

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
    setAutoScan(false);
  }, []);

  // Cleanup otomatis saat berpindah rute / unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = all.filter((d) => d.kind === "videoinput");
      setDevices(videoInputs);
      if (!selectedDeviceId && videoInputs[0]?.deviceId) {
        setSelectedDeviceId(videoInputs[0].deviceId);
      }
    } catch {
      // abaikan jika izin belum diberikan
    }
  }, [selectedDeviceId]);

  const startCamera = useCallback(
    async (deviceIdOverride) => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError({
          type: "unsupported",
          message:
            "Browser tidak mendukung akses kamera (MediaDevices API). Gunakan tombol Simulasi Pindai atau Catat Manual.",
        });
        return;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      const targetDevice = deviceIdOverride ?? selectedDeviceId;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: targetDevice
            ? {
                deviceId: { exact: targetDevice },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              }
            : {
                facingMode: "user",
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraOn(true);
        await refreshDevices();
      } catch (err) {
        if (
          err.name === "NotAllowedError" ||
          err.name === "PermissionDeniedError"
        ) {
          setCameraError({
            type: "permission",
            message:
              "Izin akses kamera ditolak oleh browser. Aktifkan izin kamera pada bilah alamat browser, lalu coba lagi.",
          });
        } else if (
          err.name === "NotFoundError" ||
          err.name === "DevicesNotFoundError"
        ) {
          setCameraError({
            type: "notfound",
            message:
              "Perangkat kamera/webcam tidak terdeteksi. Pastikan webcam USB terpasang atau gunakan tombol Simulasi / Catat Manual.",
          });
        } else {
          setCameraError({
            type: "other",
            message: `Tidak dapat membuka kamera: ${err.message || err.name}`,
          });
        }
        setCameraOn(false);
      }
    },
    [selectedDeviceId, refreshDevices],
  );

  // Tangkapan frame canvas JPEG quality 0.8 (orientasi normal, tidak dicerminkan)
  const captureFrameBlob = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !cameraOn || video.readyState < 2) {
      return new Blob([], { type: "image/jpeg" });
    }
    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    // Draw normal orientation (video preview itself is mirrored via CSS scale-x-[-1])
    ctx.drawImage(video, 0, 0, w, h);
    return new Promise((resolve) => {
      canvas.toBlob(
        (blob) => resolve(blob || new Blob([], { type: "image/jpeg" })),
        "image/jpeg",
        0.8,
      );
    });
  }, [cameraOn]);

  const geofenceEval = evaluateGeofence(gpsState?.coords, todayData?.settings);
  const isScanLockedByGps =
    isGuru &&
    geofenceEval.enforceGeofenceForGuru &&
    (!gpsState?.coords || !geofenceEval.withinGeofence);

  useEffect(() => {
    if (isScanLockedByGps && cameraOn) {
      stopCameraStream();
    }
  }, [isScanLockedByGps, cameraOn, stopCameraStream]);

  const executeRecognition = useCallback(
    async (simulatedNis = null) => {
      if (scanningNow) return;
      if (isScanLockedByGps) {
        showToast({
          type: "warning",
          title: "Scan Presensi Terkunci",
          message: gpsState?.coords
            ? `Anda berada di luar jangkauan sekolah (${formatDistance(geofenceEval.distanceMeters)} > ${formatDistance(geofenceEval.radiusMeters)}).`
            : "Lokasi GPS belum terdeteksi. Aktifkan izin lokasi browser terlebih dahulu.",
        });
        return;
      }
      setScanningNow(true);
      try {
        const blob = await captureFrameBlob();
        const formData = new FormData();
        formData.append("frame", blob, `frame-${Date.now()}.jpg`);

        const result = await attendanceApi.recognizeFace(formData, {
          simulatedNis,
          className: selectedClass,
          gpsCoords: gpsState?.coords || null,
        });
        const nis = result.record.nis;
        const now = Date.now();
        const lastLoggedAt = cooldownMapRef.current.get(nis) || 0;

        if (now - lastLoggedAt < COOLDOWN_MS) {
          showToast({
            type: "warning",
            title: "Cooldown 5 Detik Aktif",
            message: `${result.record.name} baru saja dipindai. Mencegah duplikasi data.`,
            duration: 2500,
          });
          return;
        }

        cooldownMapRef.current.set(nis, now);
        setLastResult(result);

        if (soundEnabled) {
          playBeep(result.record.status === "Terlambat");
        }

        if (result.duplicate) {
          showToast({
            type: "warning",
            title: "Sudah Presensi Hari Ini",
            message: `${result.record.name} telah tercatat pukul ${result.record.time} WIB.`,
          });
        } else {
          showToast({
            type: result.record.status === "Terlambat" ? "warning" : "success",
            title:
              result.record.status === "Terlambat"
                ? "Presensi Tercatat (Terlambat)"
                : "Presensi Berhasil Tercatat",
            message: `${result.record.name} (${result.record.className}) · ${result.record.time} WIB`,
          });
          await loadToday();
        }
      } catch (err) {
        showToast({
          type: "error",
          title: "Gagal Memindai Wajah",
          message: err.message,
        });
      } finally {
        setScanningNow(false);
      }
    },
    [
      scanningNow,
      isScanLockedByGps,
      gpsState,
      geofenceEval.distanceMeters,
      geofenceEval.radiusMeters,
      captureFrameBlob,
      selectedClass,
      soundEnabled,
      showToast,
      loadToday,
    ]
  );

  // Auto-scan periodik setiap 2.2 detik saat kamera & autoScan aktif
  useEffect(() => {
    if (!cameraOn || !autoScan) return undefined;
    const timer = setInterval(() => {
      executeRecognition();
    }, 2200);
    return () => clearInterval(timer);
  }, [cameraOn, autoScan, executeRecognition]);

  const enterKioskMode = () => {
    setKioskMode(true);
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    showToast({
      type: "info",
      title: "Mode Fullscreen Kiosk Aktif",
      message: "Navbar & footer disembunyikan. Gunakan PIN Admin untuk keluar.",
    });
  };

  const handleVerifyPinExit = (e) => {
    e.preventDefault();
    const expectedPin = todayData?.settings?.kioskPin || "1234";
    if (pinInput.trim() === String(expectedPin)) {
      setKioskMode(false);
      setPinModalOpen(false);
      setPinInput("");
      setPinError("");
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      showToast({
        type: "success",
        title: "Keluar dari Mode Kiosk",
        message: "Kembali ke mode manajemen admin.",
      });
    } else {
      setPinError("PIN Admin tidak sesuai. Silakan coba lagi.");
    }
  };

  const handleOpenManualModal = () => {
    const firstWaiting = todayData?.waitingStudents?.[0]?.nis || "";
    setManualNis(firstWaiting);
    setManualStatus("Tepat Waktu");
    setManualNote("Kendala pencahayaan kamera saat pemindaian wajah");
    setManualOpen(true);
  };

  const handleSaveManualFallback = async (e) => {
    e.preventDefault();
    if (!manualNis) {
      showToast({
        type: "warning",
        title: "Pilih Murid",
        message: "Silakan pilih murid terlebih dahulu.",
      });
      return;
    }
    setSavingManual(true);
    try {
      const rec = await attendanceApi.recordManual({
        nis: manualNis,
        date: getTodayISO(0),
        time: getCurrentTimeWIB(),
        status: manualStatus,
        note: manualNote,
      });
      setLastResult({ duplicate: false, record: rec, confidence: null });
      if (soundEnabled) playBeep(rec.status === "Terlambat");
      showToast({
        type: "success",
        title: "Presensi Manual Tersimpan",
        message: `${rec.name} tercatat sebagai ${rec.status} (Input Manual).`,
      });
      setManualOpen(false);
      await loadToday();
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal menyimpan presensi manual",
        message: err.message,
      });
    } finally {
      setSavingManual(false);
    }
  };

  const waiting = todayData?.waitingStudents || [];
  const attendedRecords = todayData?.records || [];
  const latestScanRecord = lastResult?.record || attendedRecords[0] || null;
  const settings = todayData?.settings;

  return (
    <Layout
      hideChrome={kioskMode}
      footerNote="SIKECE Face Recognition · Verifikasi Real-Time"
    >
      {/* Header khusus saat Mode Kiosk */}
      {kioskMode ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-dark px-5 py-3.5 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
              <ScanFace size={22} />
            </span>
            <div>
              <p className="text-base font-bold">
                SIKECE Kiosk · MA Sirnamiskin
              </p>
              <p className="text-xs text-white/70">
                Arahkan wajah ke kamera untuk presensi otomatis · Jam masuk{" "}
                {settings?.jamMasuk || "07:00"} WIB
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenManualModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
            >
              <ClipboardEdit size={15} />
              Catat Manual
            </button>
            <button
              type="button"
              onClick={() => {
                setPinInput("");
                setPinError("");
                setPinModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-light px-3.5 py-2 text-xs font-bold text-brand-dark hover:opacity-90"
            >
              <Lock size={14} />
              Keluar Kiosk (PIN)
            </button>
          </div>
        </div>
      ) : (
        <PageHeader
          title="Scan Presensi Wajah"
          description="Arahkan wajah siswa ke kamera untuk verifikasi identitas biometrik secara otomatis dan real-time."
          breadcrumbs={[
            { label: "SIKECE", to: "/dashboard" },
            { label: "Scan Presensi" },
          ]}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter kelas pada layar scan"
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-sm font-medium text-brand-dark shadow-sm outline-none focus:border-brand"
              >
                {!isGuru && <option value="Semua Kelas">Semua Kelas</option>}
                {classes.map((c) => (
                  <option key={c.id} value={c.name}>
                    Kelas {c.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={isScanLockedByGps}
                onClick={enterKioskMode}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-dark px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Maximize2 size={15} />
                Mode Kiosk
              </button>
            </div>
          }
        />
      )}

      {/* Status GPS Geofencing khusus Guru */}
      {isGuru && geofenceEval.enforceGeofenceForGuru && (
        <div
          role="status"
          className={`mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-4 shadow-sm ${
            gpsState?.coords && geofenceEval.withinGeofence
              ? "border-emerald-200 bg-brand-light/70 text-brand-dark"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                gpsState?.coords && geofenceEval.withinGeofence
                  ? "bg-brand text-white"
                  : "bg-red-600 text-white"
              }`}
            >
              {gpsState?.coords && geofenceEval.withinGeofence ? (
                <MapPin size={20} />
              ) : (
                <Lock size={19} />
              )}
            </span>
            <div>
              <p className="text-sm font-bold">
                {gpsState?.coords && geofenceEval.withinGeofence
                  ? "Lokasi Terverifikasi — Di Dalam Area Sekolah"
                  : gpsState?.coords
                  ? "Anda Berada di Luar Jangkauan Sekolah"
                  : "Lokasi GPS Belum Terdeteksi — Scan Presensi Dikunci"}
              </p>
              <p className="mt-0.5 text-xs opacity-85">
                {gpsState?.coords && geofenceEval.withinGeofence ? (
                  <>
                    Jarak Anda <strong>{formatDistance(geofenceEval.distanceMeters)}</strong> dari titik pusat MA Sirnamiskin (batas radius{" "}
                    <strong>{formatDistance(geofenceEval.radiusMeters)}</strong>). Fitur Scan Presensi aktif.
                  </>
                ) : gpsState?.coords ? (
                  <>
                    Jarak Anda saat ini{" "}
                    <strong>{formatDistance(geofenceEval.distanceMeters)}</strong> dari titik sekolah MA Sirnamiskin (batas maksimal{" "}
                    <strong>{formatDistance(geofenceEval.radiusMeters)}</strong>). Anda tetap dapat mengakses Dashboard & Laporan, namun fitur Scan Presensi dikunci hingga Anda berada di dalam area sekolah.
                  </>
                ) : (
                  gpsState?.error ||
                  "Aktifkan izin lokasi (GPS) pada browser untuk memverifikasi apakah Anda berada di dalam area sekolah."
                )}
              </p>
              {gpsState?.coords && (
                <p className="mt-1 font-mono text-[11px] opacity-70">
                  Koordinat Anda: {gpsState.coords.lat.toFixed(6)}, {gpsState.coords.lng.toFixed(6)}
                  {gpsState.accuracy ? ` (±${gpsState.accuracy} m)` : ""}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={gpsState?.loading}
            onClick={() => refreshGpsPosition(user)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm transition-colors disabled:opacity-60 ${
              gpsState?.coords && geofenceEval.withinGeofence
                ? "bg-white text-brand-dark hover:bg-brand-surface"
                : "bg-red-600 text-white hover:bg-red-700"
            }`}
          >
            <RefreshCw size={14} className={gpsState?.loading ? "animate-spin" : ""} />
            {gpsState?.loading ? "Mengecek GPS..." : "Perbarui Lokasi GPS"}
          </button>
        </div>
      )}

      {!loading && todayData && (
        <StatCards
          summary={todayData.summary}
          scopeLabel={
            selectedClass === "Semua Kelas"
              ? "Seluruh kelas aktif"
              : `Kelas ${selectedClass}`
          }
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.45fr_1fr]">
        {/* Kartu Kamera Utama */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-brand-dark">
                Kamera Face Recognition
              </h2>
              <p className="text-xs text-brand-dark/55">
                {settings?.sessionLabel || "Sesi Pagi"} · Jam masuk{" "}
                {settings?.jamMasuk || "07:00"} WIB (toleransi{" "}
                {settings?.toleransiMenit ?? 5} menit)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {devices.length > 0 && (
                <select
                  aria-label="Pilih perangkat kamera"
                  value={selectedDeviceId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedDeviceId(nextId);
                    if (cameraOn) startCamera(nextId);
                  }}
                  className="max-w-[190px] truncate rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-brand-dark outline-none focus:border-brand"
                >
                  {devices.map((dev, i) => (
                    <option key={dev.deviceId || i} value={dev.deviceId}>
                      {dev.label || `Kamera ${i + 1}`}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                aria-label={
                  soundEnabled ? "Matikan suara beep" : "Aktifkan suara beep"
                }
                onClick={() => setSoundEnabled((v) => !v)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-brand-dark hover:bg-brand-surface"
              >
                {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
            </div>
          </div>

          {/* Viewport Video Live / Placeholder */}
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-brand-dark text-white">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full scale-x-[-1] object-cover ${
                cameraOn ? "block" : "hidden"
              }`}
            />
            {/* Canvas tersembunyi untuk kompresi JPEG normal (tidak dicerminkan) */}
            <canvas ref={canvasRef} className="hidden" />

            {/* Overlay Bingkai Wajah */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <div className="relative flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52">
                <span className="absolute left-0 top-0 h-7 w-7 rounded-tl-lg border-l-[3px] border-t-[3px] border-brand-light" />
                <span className="absolute right-0 top-0 h-7 w-7 rounded-tr-lg border-r-[3px] border-t-[3px] border-brand-light" />
                <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-lg border-b-[3px] border-l-[3px] border-brand-light" />
                <span className="absolute bottom-0 right-0 h-7 w-7 rounded-br-lg border-b-[3px] border-r-[3px] border-brand-light" />
                {!cameraOn && !cameraError && (
                  <Camera size={34} className="text-white/75" />
                )}
              </div>

              {!cameraOn && !cameraError && (
                <div className="mt-3 text-center">
                  <p className="text-base font-semibold">
                    Kamera Belum Diaktifkan
                  </p>
                  <p className="text-xs text-white/60">
                    Klik "Buka Kamera" atau gunakan tombol simulasi pindai wajah
                    di bawah.
                  </p>
                </div>
              )}
            </div>

            {/* Badge Status Kamera */}
            <div className="absolute left-4 top-4 flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  cameraOn ? "bg-brand text-white" : "bg-black/45 text-white/90"
                }`}
              >
                {cameraOn ? (
                  <>
                    <span className="h-2 w-2 animate-pulse rounded-full bg-brand-light" />
                    Kamera Aktif {autoScan ? "· Auto-Scan" : ""}
                  </>
                ) : (
                  <>
                    <VideoOff size={13} />
                    Kamera Nonaktif
                  </>
                )}
              </span>
            </div>

            {/* Overlay Terkunci karena di Luar Radius GPS */}
            {isScanLockedByGps && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-brand-dark/95 p-6 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/20 text-red-300">
                  <Lock size={24} />
                </span>
                <p className="mt-3 text-base font-bold text-white">
                  {gpsState?.coords
                    ? "Anda Berada di Luar Jangkauan Sekolah"
                    : "Verifikasi Lokasi GPS Diperlukan"}
                </p>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-white/75">
                  {gpsState?.coords
                    ? `Jarak Anda ${formatDistance(geofenceEval.distanceMeters)} dari MA Sirnamiskin (batas radius ${formatDistance(geofenceEval.radiusMeters)}). Kamera & pemindaian wajah dinonaktifkan.`
                    : gpsState?.error ||
                      "Izinkan akses lokasi (GPS) di browser untuk membuka fitur kamera dan Scan Presensi."}
                </p>
                <button
                  type="button"
                  disabled={gpsState?.loading}
                  onClick={() => refreshGpsPosition(user)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand/90 disabled:opacity-60"
                >
                  <RefreshCw size={14} className={gpsState?.loading ? "animate-spin" : ""} />
                  {gpsState?.loading ? "Mengecek Lokasi..." : "Cek Ulang Lokasi GPS"}
                </button>
              </div>
            )}

            {/* Error Izin / Perangkat Kamera */}
            {cameraError && !isScanLockedByGps && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-brand-dark/95 p-6 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-warn-bg text-warn-text">
                  <AlertTriangle size={24} />
                </span>
                <p className="mt-3 text-base font-bold">
                  Akses Kamera Terkendala
                </p>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-white/75">
                  {cameraError.message}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => startCamera()}
                    className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand/90"
                  >
                    Coba Lagi
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenManualModal}
                    className="rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25"
                  >
                    Catat Manual
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Panel Kontrol Kamera & Fallback Darurat */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isScanLockedByGps}
                onClick={() => (cameraOn ? stopCameraStream() : startCamera())}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  cameraOn
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-brand hover:bg-brand-dark"
                }`}
              >
                {cameraOn ? <VideoOff size={16} /> : <Camera size={16} />}
                {cameraOn ? "Matikan Kamera" : "Buka Kamera"}
              </button>

              <button
                type="button"
                disabled={scanningNow || isScanLockedByGps}
                onClick={() => executeRecognition()}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-light px-4 py-2.5 text-sm font-semibold text-brand-dark transition-colors hover:bg-brand-light/80 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Sparkles size={16} className="text-brand" />
                {scanningNow ? "Memverifikasi..." : "Pindai Wajah Sekarang"}
              </button>

              {cameraOn && !isScanLockedByGps && (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-brand-dark">
                  <input
                    type="checkbox"
                    checked={autoScan}
                    onChange={(e) => setAutoScan(e.target.checked)}
                    className="h-4 w-4 accent-brand"
                  />
                  Auto-Scan (2,2 dtk)
                </label>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenManualModal}
              className="inline-flex items-center gap-2 rounded-xl border border-warn-text/30 bg-warn-bg px-4 py-2.5 text-sm font-semibold text-warn-text transition-colors hover:opacity-90"
            >
              <ClipboardEdit size={16} />
              Catat Manual
            </button>
          </div>

          <p className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5 text-xs text-brand-dark/50">
            <ShieldCheck size={14} className="shrink-0 text-brand" />
            Frame JPEG (quality 0.8) dikirim dengan orientasi normal ke layanan
            InsightFace dengan jeda anti-duplikasi 5 detik per siswa.
          </p>

          {/* Kartu Konfirmasi Presensi Terakhir */}
          {latestScanRecord && (
            <div
              className={`mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-4 ${
                latestScanRecord.status === "Terlambat"
                  ? "bg-warn-bg text-warn-text"
                  : "bg-brand-light text-brand-dark"
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${
                    latestScanRecord.status === "Terlambat"
                      ? "bg-warn-text"
                      : "bg-brand"
                  }`}
                >
                  <CheckCircle2 size={20} />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                    Konfirmasi Presensi Terakhir
                  </p>
                  <p className="text-base font-bold">
                    {latestScanRecord.name} berhasil tercatat
                  </p>
                  <p className="text-xs opacity-75">
                    {latestScanRecord.nis} · Kelas {latestScanRecord.className}{" "}
                    · {latestScanRecord.method}
                    {latestScanRecord.confidence
                      ? ` · Akurasi ${Math.round(latestScanRecord.confidence * 100)}%`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1">
                <StatusBadge status={latestScanRecord.status} />
                <span className="text-xs font-bold opacity-80">
                  {latestScanRecord.time} WIB
                </span>
              </div>
            </div>
          )}

          {/* 3 Langkah Panduan */}
          {!kioskMode && (
            <div className="mt-6">
              <p className="mb-3 text-sm font-bold text-brand-dark">
                Alur Presensi Wajah dalam 3 Langkah
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {STEPS.map((step, i) => (
                  <div
                    key={step.title}
                    className="flex gap-3 rounded-xl bg-brand-surface/70 p-3"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-brand-dark">
                      {i + 1}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-brand-dark">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs text-brand-dark/55">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Kolom Kanan: Antrean Belum Presensi & Daftar Sudah Presensi */}
        <div className="flex flex-col gap-6">
          {/* Belum Presensi */}
          <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex items-center justify-between rounded-t-xl bg-warn-bg px-5 py-3.5">
              <p className="text-sm font-bold text-warn-text">Belum Presensi</p>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-warn-text">
                {waiting.length} murid
              </span>
            </div>
            <ul className="max-h-[280px] divide-y divide-slate-100 overflow-y-auto">
              {waiting.length === 0 ? (
                <li className="px-5 py-6 text-center text-xs text-brand-dark/50">
                  Seluruh murid pada filter ini telah tercatat hadir.
                </li>
              ) : (
                waiting.map((s) => (
                  <li
                    key={s.nis}
                    className="flex items-center justify-between gap-2 px-5 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={s.name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-brand-dark">
                          {s.name}
                        </p>
                        <p className="text-xs text-brand-dark/50">
                          {s.nis} · {s.className}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => executeRecognition(s.nis)}
                      className="shrink-0 rounded-lg bg-brand-light px-2.5 py-1 text-xs font-semibold text-brand-dark transition-colors hover:bg-brand hover:text-white"
                    >
                      Simulasi Scan
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>

          {/* Sudah Presensi */}
          <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex items-center justify-between rounded-t-xl bg-brand-light px-5 py-3.5">
              <p className="text-sm font-bold text-brand-dark">
                Tercatat Hari Ini
              </p>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-brand-dark">
                {attendedRecords.length} catatan
              </span>
            </div>
            <ul className="max-h-[380px] divide-y divide-slate-100 overflow-y-auto">
              {attendedRecords.length === 0 ? (
                <li className="px-5 py-6 text-center text-xs text-brand-dark/50">
                  Belum ada catatan presensi hari ini.
                </li>
              ) : (
                attendedRecords.map((rec) => (
                  <li
                    key={rec.id}
                    className="flex items-center justify-between gap-2 px-5 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={rec.name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-brand-dark">
                          {rec.name}
                        </p>
                        <p className="text-xs text-brand-dark/50">
                          {rec.className} · {rec.time} WIB
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={rec.status} />
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </div>

      {/* Modal PIN untuk Keluar Mode Kiosk */}
      <Modal
        open={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        title="Masukkan PIN Admin"
        description="Diperlukan PIN Admin untuk keluar dari Mode Fullscreen Kiosk (default: 1234)."
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPinModalOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-surface"
            >
              Batal
            </button>
            <button
              type="submit"
              form="kiosk-pin-form"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              <Minimize2 size={15} />
              Keluar Kiosk
            </button>
          </>
        }
      >
        <form
          id="kiosk-pin-form"
          onSubmit={handleVerifyPinExit}
          className="space-y-3"
        >
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value);
              setPinError("");
            }}
            placeholder="Masukkan 4 digit PIN Admin"
            className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-center text-lg font-bold tracking-[0.4em] text-brand-dark outline-none focus:border-brand"
          />
          {pinError && (
            <p className="text-center text-xs font-semibold text-red-600">
              {pinError}
            </p>
          )}
        </form>
      </Modal>

      {/* Modal Fallback Darurat Catat Manual */}
      <Modal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Catat Presensi Manual (Darurat)"
        description="Gunakan bila pencahayaan ekstrem atau kendala kamera menghambat verifikasi wajah."
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-surface"
            >
              Batal
            </button>
            <button
              type="submit"
              form="scan-manual-form"
              disabled={savingManual}
              className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {savingManual ? "Menyimpan..." : "Simpan Presensi"}
            </button>
          </>
        }
      >
        <form
          id="scan-manual-form"
          onSubmit={handleSaveManualFallback}
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="manual-student-select"
              className="mb-1.5 block text-xs font-semibold text-brand-dark"
            >
              Pilih Murid
            </label>
            <select
              id="manual-student-select"
              value={manualNis}
              onChange={(e) => setManualNis(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-brand-dark outline-none focus:border-brand"
            >
              <option value="">-- Pilih Murid --</option>
              {waiting.map((s) => (
                <option key={s.nis} value={s.nis}>
                  {s.name} ({s.nis} · {s.className})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="manual-status-select"
              className="mb-1.5 block text-xs font-semibold text-brand-dark"
            >
              Status Kehadiran
            </label>
            <select
              id="manual-status-select"
              value={manualStatus}
              onChange={(e) => setManualStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-brand-dark outline-none focus:border-brand"
            >
              <option value="Tepat Waktu">Hadir (Tepat Waktu)</option>
              <option value="Terlambat">Hadir (Terlambat)</option>
              <option value="Izin">Izin</option>
              <option value="Sakit">Sakit</option>
              <option value="Alpa">Alpa</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="manual-note-input"
              className="mb-1.5 block text-xs font-semibold text-brand-dark"
            >
              Catatan Keterangan
            </label>
            <input
              id="manual-note-input"
              type="text"
              value={manualNote}
              onChange={(e) => setManualNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-brand-dark outline-none focus:border-brand"
            />
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
