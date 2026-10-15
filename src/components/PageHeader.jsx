import { CalendarDays } from "lucide-react";
import { currentClass, todayLabel } from "../data/dummyData";

export default function PageHeader({ title, description }) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div>
        <p className="mb-2 text-sm text-brand-dark/50">
          Presensi sekolah <span className="mx-1">›</span>
          <span className="font-medium text-brand-dark/70">
            Kelas {currentClass.name}
          </span>
        </p>
        <h1 className="text-4xl font-extrabold text-brand-dark">{title}</h1>
        {description && (
          <p className="mt-2 max-w-xl text-brand-dark/60">{description}</p>
        )}
      </div>

      <div className="flex items-center gap-2 rounded-full border border-brand-dark/10 bg-white px-4 py-2 text-sm font-medium text-brand-dark shadow-sm">
        <CalendarDays size={16} className="text-brand-dark/50" />
        {todayLabel}
      </div>
    </div>
  );
}
