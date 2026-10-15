import { CheckCircle2, Clock } from "lucide-react";

export default function StatusBadge({ attended, label }) {
  if (attended) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand-dark">
        <CheckCircle2 size={14} />
        {label || "Sudah presensi"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-bg px-3 py-1 text-xs font-semibold text-warn-text">
      <Clock size={14} />
      {label || "Belum presensi"}
    </span>
  );
}
