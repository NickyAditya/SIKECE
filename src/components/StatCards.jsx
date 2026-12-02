import { Users, UserCheck, UserX, TrendingUp } from "lucide-react";

function Card({ icon: Icon, label, value, caption, tone = "light" }) {
  const isDark = tone === "dark";
  return (
    <div
      className={[
        "rounded-xl border p-5 shadow-sm",
        isDark
          ? "border-brand-dark bg-brand-dark text-white"
          : "border-slate-200/80 bg-white text-brand-dark",
      ].join(" ")}
    >
      <div className="flex items-center gap-3">
        <span
          className={[
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            isDark ? "bg-white/10" : "bg-brand-light",
          ].join(" ")}
        >
          <Icon
            size={18}
            strokeWidth={2.25}
            className={isDark ? "text-white" : "text-brand"}
          />
        </span>
        <span
          className={
            isDark
              ? "text-sm font-medium text-white/75"
              : "text-sm font-medium text-brand-dark/65"
          }
        >
          {label}
        </span>
      </div>
      <p className="mt-3 text-3xl font-extrabold tracking-tight">{value}</p>
      <p
        className={
          isDark ? "mt-1 text-xs text-white/70" : "mt-1 text-xs text-brand-dark/55"
        }
      >
        {caption}
      </p>
    </div>
  );
}

export default function StatCards({ summary, scopeLabel = "Seluruh kelas aktif" }) {
  const {
    total = 0,
    attended = 0,
    onTime = 0,
    late = 0,
    izin = 0,
    sakit = 0,
    alpa = 0,
    pending = 0,
    rate = 0,
  } = summary || {};

  const attendedCaption =
    late > 0
      ? `${onTime} tepat waktu · ${late} terlambat`
      : `${onTime} hadir tepat waktu`;

  const nonPresentExtras = izin + sakit + alpa;
  const pendingCaption =
    nonPresentExtras > 0
      ? `Menunggu scan · ${nonPresentExtras} izin/sakit/alpa`
      : "Menunggu pemindaian wajah";

  return (
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card
        icon={Users}
        label="Total Murid"
        value={total}
        caption={scopeLabel}
      />
      <Card
        icon={UserCheck}
        label="Sudah Presensi"
        value={attended}
        caption={attendedCaption}
      />
      <Card
        icon={UserX}
        label="Belum Presensi"
        value={pending}
        caption={pendingCaption}
      />
      <Card
        icon={TrendingUp}
        label="Kehadiran Hari Ini"
        value={`${Number(rate).toFixed(1).replace(".", ",")}%`}
        caption={`${attended} dari ${total} murid hadir`}
        tone="dark"
      />
    </div>
  );
}
