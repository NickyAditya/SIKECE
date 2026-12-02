import { Link } from "react-router-dom";
import { CalendarDays, ChevronRight } from "lucide-react";
import { formatDateLongIndo, getTodayISO } from "../utils/attendanceUtils";

export default function PageHeader({
  title,
  description,
  breadcrumbs = [{ label: "SIKECE Admin", to: "/dashboard" }],
  actions,
  showDate = true,
}) {
  const todayText = formatDateLongIndo(getTodayISO(0));

  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between print:hidden">
      <div>
        <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1 text-xs sm:text-sm text-brand-dark/55">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1">
                {idx > 0 && <ChevronRight size={14} className="text-brand-dark/35" />}
                {crumb.to && !isLast ? (
                  <Link
                    to={crumb.to}
                    className="transition-colors hover:text-brand-dark"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className={isLast ? "font-semibold text-brand-dark/80" : ""}>
                    {crumb.label}
                  </span>
                )}
              </span>
            );
          })}
        </nav>

        <h1 className="text-2xl font-extrabold tracking-tight text-brand-dark sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm text-brand-dark/65">
            {description}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {showDate && (
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-brand-dark shadow-sm">
            <CalendarDays size={15} className="text-brand" />
            <span>{todayText}</span>
          </div>
        )}
        {actions}
      </div>
    </div>
  );
}
