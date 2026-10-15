import { Users, UserCheck, UserX, TrendingUp } from "lucide-react";
import { currentClass } from "../data/dummyData";

function Card({ icon: Icon, label, value, caption, tone = "light" }) {
  const isDark = tone === "dark";
  return (
    <div
      className={[
        "flex-1 rounded-2xl p-5 shadow-sm",
        isDark ? "bg-brand-dark text-white" : "bg-white text-brand-dark",
      ].join(" ")}
    >
      <div className="flex items-center gap-3">
        <span
          className={[
            "flex h-10 w-10 items-center justify-center rounded-xl",
            isDark ? "bg-white/10" : "bg-brand-light",
          ].join(" ")}
        >
          <Icon size={18} strokeWidth={2.25} className={isDark ? "text-white" : "text-brand"} />
        </span>
        <span className={isDark ? "text-sm text-white/70" : "text-sm text-brand-dark/60"}>
          {label}
        </span>
      </div>
      <p className="mt-3 text-3xl font-extrabold">{value}</p>
      <p className={isDark ? "mt-1 text-sm text-white/60" : "mt-1 text-sm text-brand-dark/50"}>
        {caption}
      </p>
    </div>
  );
}

export default function StatCards({ summary }) {
  const { total, attended, pending, rate } = summary;

  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row">
      <Card icon={Users} label="Total murid" value={total} caption={`Kelas ${currentClass.name}`} />
      <Card icon={UserCheck} label="Sudah presensi" value={attended} caption="Hadir tepat waktu" />
      <Card icon={UserX} label="Belum presensi" value={pending} caption="Menunggu pemindaian" />
      <Card
        icon={TrendingUp}
        label="Kehadiran hari ini"
        value={`${rate.toString().replace(".", ",")}%`}
        caption={`${attended} dari ${total} murid`}
        tone="dark"
      />
    </div>
  );
}
