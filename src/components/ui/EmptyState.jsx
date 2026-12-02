import { FolderOpen } from "lucide-react";

export default function EmptyState({
  icon: Icon = FolderOpen,
  title = "Data belum tersedia",
  description = "Tidak ada data yang cocok dengan filter atau pencarian saat ini.",
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-brand-dark/15 bg-brand-surface/50 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
        <Icon size={24} />
      </span>
      <h3 className="mt-3 text-base font-bold text-brand-dark">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-brand-dark/60">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
