import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  VideoOff,
  Upload,
  Save,
  Trash2,
  CheckCircle2,
  ScanFace,
  History,
  Info,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import Avatar from "../components/Avatar";
import StatusBadge from "../components/StatusBadge";
import { TableSkeleton } from "../components/ui/Skeleton";
import EmptyState from "../components/ui/EmptyState";
import { attendanceApi, classesApi, studentsApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatDateShortIndo } from "../utils/attendanceUtils";

const POSES = [
  { key: "front", label: "Hadap Depan", hint: "Tatap lurus ke lensa kamera." },
  { key: "left", label: "Serong Kiri", hint: "Tolehkan wajah 20° ke kiri." },
  { key: "right", label: "Serong Kanan", hint: "Tolehkan wajah 20° ke kanan." },
];

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export default function DetailMurid() {
  const { nis } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const { showToast } = useToast();

  const canEdit = can("students:write").allowed;
  const canManageFaces = can("students:faces").allowed;

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [allStudents, setAllStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [history, setHistory] = useState([]);

  // Biodata form
  const [form, setForm] = useState({
    name: "",
    className: "",
    gender: "L",
    parentPhone: "",
    active: true,
  });

  // Guided Multi-Angle Face Capture
  const [samples, setSamples] = useState({ front: null, left: null, right: null });
  const [activePose, setActivePose] = useState("front");
  const [saving, setSaving] = useState(false);

  // Webcam state
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraMsg, setCameraMsg] = useState("");

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const [stu, stuAll, clsList, recList] = await Promise.all([
        studentsApi.getByNis(nis),
        studentsApi.getAll(),
        classesApi.getAll(),
        attendanceApi.getHistory({ nis }),
      ]);
      setStudent(stu);
      setAllStudents(stuAll);
      setClasses(clsList);
      setHistory(recList);
      setForm({
        name: stu.name,
        className: stu.className,
        gender: stu.gender,
        parentPhone: stu.parentPhone || "",
        active: stu.active !== false,
      });
      setSamples({
        front: stu.faceSamples?.front || null,
        left: stu.faceSamples?.left || null,
        right: stu.faceSamples?.right || null,
      });
      // Pilih pose pertama yang belum diisi
      const firstEmpty = POSES.find((p) => !stu.faceSamples?.[p.key])?.key || "front";
      setActivePose(firstEmpty);
    } catch (err) {
      showToast({
        type: "error",
        title: "Murid tidak ditemukan",
        message: err.message,
      });
      navigate("/daftar-murid", { replace: true });
    } finally {
      setLoading(false);
    }
  }, [nis, navigate, showToast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const startCamera = async () => {
    setCameraMsg("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraMsg("Browser tidak mendukung webcam. Gunakan fitur unggah foto (.jpg/.png).");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 540 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraOn(true);
    } catch (err) {
      setCameraMsg(
        err.name === "NotAllowedError"
          ? "Izin kamera ditolak. Aktifkan izin kamera browser atau unggah file foto."
          : "Kamera tidak terdeteksi. Gunakan opsi unggah file foto (.jpg/.png)."
      );
    }
  };

  const capturePoseFromWebcam = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !cameraOn) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    // Simpan dengan orientasi normal (tidak mirror) untuk model InsightFace
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    const updated = { ...samples, [activePose]: dataUrl };
    setSamples(updated);

    const nextEmpty = POSES.find((p) => !updated[p.key]);
    if (nextEmpty) {
      setActivePose(nextEmpty.key);
    }
    showToast({
      type: "success",
      title: "Foto Pose Diambil",
      message: `Pose "${POSES.find((p) => p.key === activePose)?.label}" berhasil direkam.`,
      duration: 2500,
    });
  };

  const handleUploadFile = (poseKey, file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/jpg"].includes(file.type)) {
      showToast({
        type: "error",
        title: "Format tidak didukung",
        message: "Unggah foto berformat .jpg atau .png.",
      });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      showToast({
        type: "error",
        title: "Ukuran file terlalu besar",
        message: "Maksimal ukuran foto wajah adalah 2 MB.",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSamples((prev) => ({ ...prev, [poseKey]: reader.result }));
      showToast({
        type: "success",
        title: "Foto Diunggah",
        message: `Foto pose "${POSES.find((p) => p.key === poseKey)?.label}" siap disimpan.`,
        duration: 2500,
      });
    };
    reader.readAsDataURL(file);
  };

  const saveAll = async (goToNextUnregistered = false) => {
    if (!form.name.trim()) {
      showToast({
        type: "warning",
        title: "Nama wajib diisi",
        message: "Nama lengkap murid tidak boleh kosong.",
      });
      return;
    }
    setSaving(true);
    try {
      await studentsApi.update(nis, form);
      const updatedStudent = await studentsApi.uploadFaces(nis, samples);
      setStudent(updatedStudent);

      showToast({
        type: "success",
        title: "Perubahan Tersimpan",
        message: `Biodata dan dataset wajah ${updatedStudent.name} berhasil diperbarui.`,
      });

      if (goToNextUnregistered) {
        const refreshedList = await studentsApi.getAll();
        const nextCandidate = refreshedList.find(
          (s) => s.nis !== nis && s.active !== false && s.faceStatus !== "registered"
        );
        if (nextCandidate) {
          stopCamera();
          navigate(`/daftar-murid/${nextCandidate.nis}`);
        } else {
          showToast({
            type: "info",
            title: "Pendataan Selesai!",
            message: "Seluruh murid aktif telah memiliki 3 pose wajah lengkap.",
          });
        }
      }
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal menyimpan",
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const completedPoses = POSES.filter((p) => Boolean(samples[p.key])).length;
  const remainingUnregistered = allStudents.filter(
    (s) => s.nis !== nis && s.active !== false && s.faceStatus !== "registered"
  ).length;

  return (
    <Layout footerNote="Detail Murid & Registrasi Dataset Wajah Multi-Sudut">
      <PageHeader
        title={student ? student.name : "Detail Murid"}
        description={
          student
            ? `NIS ${student.nis} · Kelas ${student.className} · ${
                canEdit
                  ? "Kelola biodata dan 3 pose dataset wajah."
                  : "Profil biodata, status dataset wajah, dan riwayat presensi siswa."
              }`
            : "Memuat detail siswa..."
        }
        breadcrumbs={[
          { label: "SIKECE", to: "/dashboard" },
          { label: "Daftar Murid", to: "/daftar-murid" },
          { label: student?.nis || nis },
        ]}
        showDate={false}
        actions={
          <Link
            to="/daftar-murid"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-sm font-semibold text-brand-dark shadow-sm hover:bg-brand-surface"
          >
            <ArrowLeft size={15} />
            Kembali ke Daftar
          </Link>
        }
      />

      {loading || !student ? (
        <TableSkeleton rows={5} cols={3} />
      ) : (
        <div className="space-y-6">
          {!canEdit && (
            <div className="flex items-start gap-2.5 rounded-xl border border-brand/20 bg-brand-light/70 px-4 py-3 text-xs text-brand-dark">
              <Info size={16} className="mt-0.5 shrink-0 text-brand" />
              <p className="leading-relaxed">
                <strong>Mode Lihat Saja</strong> — Anda masuk sebagai Guru/Wali Kelas. Perubahan biodata dan dataset foto wajah hanya dapat dilakukan oleh Admin.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.35fr]">
            {/* Kartu Biodata */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3.5 border-b border-slate-100 pb-4">
                <Avatar name={form.name || student.name} size="lg" tone="dark" />
                <div>
                  <h2 className="text-base font-bold text-brand-dark">Biodata Murid</h2>
                  <div className="mt-1">
                    <StatusBadge
                      status={
                        completedPoses >= 3
                          ? "registered"
                          : completedPoses > 0
                          ? "incomplete"
                          : "unregistered"
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-brand-dark">
                      NIS
                    </label>
                    <input
                      type="text"
                      disabled
                      value={student.nis}
                      className="w-full rounded-xl border border-slate-200 bg-brand-surface/70 px-3 py-2 text-sm font-mono text-brand-dark/70"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="detail-class"
                      className="mb-1.5 block text-xs font-semibold text-brand-dark"
                    >
                      Kelas
                    </label>
                    <select
                      id="detail-class"
                      disabled={!canEdit}
                      value={form.className}
                      onChange={(e) => setForm({ ...form, className: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand disabled:cursor-not-allowed disabled:bg-brand-surface/70 disabled:text-brand-dark/70"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="detail-name"
                    className="mb-1.5 block text-xs font-semibold text-brand-dark"
                  >
                    Nama Lengkap
                  </label>
                  <input
                    id="detail-name"
                    type="text"
                    disabled={!canEdit}
                    readOnly={!canEdit}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand disabled:cursor-not-allowed disabled:bg-brand-surface/70 disabled:text-brand-dark/70"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="detail-gender"
                      className="mb-1.5 block text-xs font-semibold text-brand-dark"
                    >
                      Jenis Kelamin
                    </label>
                    <select
                      id="detail-gender"
                      disabled={!canEdit}
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand disabled:cursor-not-allowed disabled:bg-brand-surface/70 disabled:text-brand-dark/70"
                    >
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="detail-phone"
                      className="mb-1.5 block text-xs font-semibold text-brand-dark"
                    >
                      No. Telepon Orang Tua
                    </label>
                    <input
                      id="detail-phone"
                      type="tel"
                      disabled={!canEdit}
                      readOnly={!canEdit}
                      value={form.parentPhone}
                      onChange={(e) =>
                        setForm({ ...form, parentPhone: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand disabled:cursor-not-allowed disabled:bg-brand-surface/70 disabled:text-brand-dark/70"
                    />
                  </div>
                </div>

                <label
                  className={`flex items-center justify-between rounded-xl border border-slate-200/80 bg-brand-surface/50 px-3.5 py-2.5 ${
                    canEdit ? "cursor-pointer" : "cursor-not-allowed opacity-80"
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-brand-dark">Status Siswa Aktif</p>
                    <p className="text-[11px] text-brand-dark/55">
                      Siswa nonaktif tidak dihitung dalam rekap presensi harian.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    className="h-4 w-4 accent-brand disabled:cursor-not-allowed"
                  />
                </label>

                {canEdit && (
                  <div className="flex flex-col gap-2.5 pt-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => saveAll(false)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
                    >
                      <Save size={16} />
                      {saving ? "Menyimpan..." : "Simpan Biodata & Dataset Wajah"}
                    </button>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => saveAll(true)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-light px-4 py-2.5 text-sm font-bold text-brand-dark transition-colors hover:bg-brand-light/80 disabled:opacity-60"
                    >
                      Simpan & Lanjut Murid Berikutnya
                      <ArrowRight size={16} />
                      {remainingUnregistered > 0 && (
                        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-brand">
                          {remainingUnregistered} tersisa
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Guided Multi-Angle Face Capture */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-brand-dark">
                    <ScanFace size={18} className="text-brand" />
                    {canManageFaces
                      ? "Registrasi Dataset Wajah Multi-Sudut"
                      : "Status Dataset Wajah Siswa"}
                  </h2>
                  <p className="text-xs text-brand-dark/55">
                    {canManageFaces
                      ? "Ambil 3 pose (depan, kiri, kanan) via webcam atau unggah file `.jpg`/`.png` (maks. 2 MB)."
                      : "Pratinjau kelengkapan 3 pose wajah terdaftar untuk pemindaian presensi."}
                  </p>
                </div>
                <span className="rounded-full bg-brand-surface px-3 py-1 text-xs font-bold text-brand-dark">
                  {completedPoses}/3 Pose Lengkap
                </span>
              </div>

              {/* Pilihan Pose & Area Webcam Capture (khusus Admin / students:faces) */}
              {canManageFaces && (
                <>
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    {POSES.map((pose) => {
                      const hasImg = Boolean(samples[pose.key]);
                      const isSelected = activePose === pose.key;
                      return (
                        <button
                          key={pose.key}
                          type="button"
                          onClick={() => setActivePose(pose.key)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                            isSelected
                              ? "border-brand bg-brand text-white"
                              : hasImg
                              ? "border-brand/25 bg-brand-light text-brand-dark"
                              : "border-slate-200 bg-white text-brand-dark hover:bg-brand-surface"
                          }`}
                        >
                          {hasImg && <CheckCircle2 size={13} />}
                          {pose.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mb-4 overflow-hidden rounded-xl bg-brand-dark text-white">
                    <div className="relative flex aspect-[16/9] max-h-[260px] w-full items-center justify-center">
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        className={`h-full w-full scale-x-[-1] object-cover ${
                          cameraOn ? "block" : "hidden"
                        }`}
                      />
                      <canvas ref={canvasRef} className="hidden" />
                      {!cameraOn && (
                        <div className="p-6 text-center">
                          <Camera size={28} className="mx-auto text-white/70" />
                          <p className="mt-2 text-sm font-semibold">
                            Pose Aktif: {POSES.find((p) => p.key === activePose)?.label}
                          </p>
                          <p className="mt-0.5 text-xs text-white/60">
                            {POSES.find((p) => p.key === activePose)?.hint}
                          </p>
                          {cameraMsg && (
                            <p className="mt-2 rounded-lg bg-warn-bg/20 px-3 py-1.5 text-xs text-warn-bg">
                              {cameraMsg}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 bg-black/25 px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => (cameraOn ? stopCamera() : startCamera())}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
                      >
                        {cameraOn ? <VideoOff size={14} /> : <Camera size={14} />}
                        {cameraOn ? "Matikan Kamera" : "Buka Webcam"}
                      </button>

                      {cameraOn && (
                        <button
                          type="button"
                          onClick={capturePoseFromWebcam}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-light px-3.5 py-1.5 text-xs font-bold text-brand-dark hover:opacity-90"
                        >
                          <Camera size={14} />
                          Ambil Foto ({POSES.find((p) => p.key === activePose)?.label})
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Grid 3 Sampel Pose */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {POSES.map((pose) => {
                  const imgSrc = samples[pose.key];
                  return (
                    <div
                      key={pose.key}
                      className="flex flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-brand-surface/40"
                    >
                      <div className="relative aspect-square w-full bg-brand-surface">
                        {imgSrc ? (
                          <>
                            <img
                              src={imgSrc}
                              alt={`Sampel wajah ${pose.label}`}
                              className="h-full w-full object-cover"
                            />
                            {canManageFaces && (
                              <button
                                type="button"
                                aria-label={`Hapus foto pose ${pose.label}`}
                                onClick={() =>
                                  setSamples((prev) => ({ ...prev, [pose.key]: null }))
                                }
                                className="absolute right-2 top-2 rounded-lg bg-black/60 p-1.5 text-white hover:bg-red-600"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </>
                        ) : (
                          <div className="flex h-full flex-col items-center justify-center p-3 text-center text-brand-dark/45">
                            <ScanFace size={24} />
                            <p className="mt-1.5 text-xs font-semibold">{pose.label}</p>
                            <p className="text-[10px]">Belum ada foto</p>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-200/70 bg-white px-2.5 py-2">
                        <span className="text-[11px] font-bold text-brand-dark">
                          {pose.label}
                        </span>
                        {canManageFaces ? (
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-surface px-2 py-1 text-[11px] font-semibold text-brand-dark hover:bg-brand-light">
                            <Upload size={11} />
                            Unggah
                            <input
                              type="file"
                              accept="image/jpeg,image/png"
                              className="hidden"
                              onChange={(e) =>
                                handleUploadFile(pose.key, e.target.files?.[0])
                              }
                            />
                          </label>
                        ) : (
                          <span className="text-[10px] font-semibold text-brand-dark/55">
                            {imgSrc ? "Tersedia" : "Kosong"}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Riwayat Kehadiran Individu */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-brand-dark">
              <History size={18} className="text-brand" />
              Riwayat Presensi Individu ({history.length} catatan)
            </h2>

            {history.length === 0 ? (
              <EmptyState
                icon={History}
                title="Belum ada riwayat presensi"
                description="Siswa ini belum memiliki log presensi yang tercatat."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-brand-dark/55">
                      <th className="py-2.5 pr-4 font-semibold">Tanggal</th>
                      <th className="py-2.5 pr-4 font-semibold">Jam Scan</th>
                      <th className="py-2.5 pr-4 font-semibold">Metode</th>
                      <th className="py-2.5 pr-4 font-semibold">Status</th>
                      <th className="py-2.5 font-semibold">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {history.map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-2.5 pr-4 font-medium text-brand-dark">
                          {formatDateShortIndo(rec.date)}
                        </td>
                        <td className="py-2.5 pr-4 text-brand-dark/75">
                          {rec.time} WIB
                        </td>
                        <td className="py-2.5 pr-4 text-brand-dark/75">{rec.method}</td>
                        <td className="py-2.5 pr-4">
                          <StatusBadge status={rec.status} />
                        </td>
                        <td className="py-2.5 text-xs text-brand-dark/60">
                          {rec.note || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
