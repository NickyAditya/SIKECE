import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  Thermometer,
  XCircle,
  ScanFace,
  CameraOff,
} from "lucide-react";

const STATUS_CONFIG = {
  "Tepat Waktu": {
    classes: "bg-brand-light text-brand-dark",
    icon: CheckCircle2,
    defaultLabel: "Tepat Waktu",
  },
  "Sudah Presensi": {
    classes: "bg-brand-light text-brand-dark",
    icon: CheckCircle2,
    defaultLabel: "Sudah Presensi",
  },
  Terlambat: {
    classes: "bg-warn-bg text-warn-text",
    icon: AlertTriangle,
    defaultLabel: "Terlambat",
  },
  "Belum Presensi": {
    classes: "bg-warn-bg text-warn-text",
    icon: Clock,
    defaultLabel: "Belum Presensi",
  },
  Izin: {
    classes: "bg-sky-50 text-sky-700 border border-sky-200/80",
    icon: FileText,
    defaultLabel: "Izin",
  },
  Sakit: {
    classes: "bg-amber-50 text-amber-800 border border-amber-200/80",
    icon: Thermometer,
    defaultLabel: "Sakit",
  },
  Alpa: {
    classes: "bg-red-50 text-red-700 border border-red-200/80",
    icon: XCircle,
    defaultLabel: "Alpa",
  },
  registered: {
    classes: "bg-brand-light text-brand-dark",
    icon: ScanFace,
    defaultLabel: "Wajah Terdaftar",
  },
  incomplete: {
    classes: "bg-warn-bg text-warn-text",
    icon: AlertTriangle,
    defaultLabel: "Perlu Foto Ulang",
  },
  unregistered: {
    classes: "bg-red-50 text-red-700 border border-red-200/80",
    icon: CameraOff,
    defaultLabel: "Belum Registrasi Wajah",
  },
};

export default function StatusBadge({ status, attended, label }) {
  const resolvedKey =
    status ||
    (attended === true
      ? "Tepat Waktu"
      : attended === false
      ? "Belum Presensi"
      : "Belum Presensi");

  const config = STATUS_CONFIG[resolvedKey] || STATUS_CONFIG["Belum Presensi"];
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${config.classes}`}
    >
      <Icon size={13} strokeWidth={2.25} />
      {label || config.defaultLabel}
    </span>
  );
}
