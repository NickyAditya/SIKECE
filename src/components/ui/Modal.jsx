import { useEffect } from "react";
import { X } from "lucide-react";

const SIZE_CLASSES = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

export default function Modal({
  open,
  onClose,
  title,
  description,
  size = "md",
  children,
  footer,
  disableBackdropClose = false,
}) {
  useEffect(() => {
    if (!open) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !disableBackdropClose) {
        onClose?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose, disableBackdropClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-brand-dark/50 p-4 backdrop-blur-[2px] print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sikece-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !disableBackdropClose) {
          onClose?.();
        }
      }}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xl ${
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 px-5 py-4">
          <div>
            <h2
              id="sikece-modal-title"
              className="text-lg font-bold text-brand-dark"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-sm text-brand-dark/60">{description}</p>
            )}
          </div>
          {!disableBackdropClose && (
            <button
              type="button"
              aria-label="Tutup dialog"
              onClick={onClose}
              className="rounded-lg p-1.5 text-brand-dark/50 transition-colors hover:bg-brand-surface hover:text-brand-dark"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200/80 bg-brand-surface/40 px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
