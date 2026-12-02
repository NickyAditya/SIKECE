import { AlertTriangle } from "lucide-react";
import Modal from "./Modal";

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = "Konfirmasi Tindakan",
  message = "Apakah Anda yakin ingin melanjutkan tindakan ini?",
  confirmLabel = "Ya, Lanjutkan",
  cancelLabel = "Batal",
  variant = "danger",
  loading = false,
}) {
  const isDanger = variant === "danger";

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      size="sm"
      disableBackdropClose={loading}
      footer={
        <>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-brand-dark transition-colors hover:bg-brand-surface disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={[
              "rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50",
              isDanger
                ? "bg-red-600 hover:bg-red-700"
                : "bg-brand hover:bg-brand-dark",
            ].join(" ")}
          >
            {loading ? "Memproses..." : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <span
          className={[
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            isDanger ? "bg-red-50 text-red-600" : "bg-warn-bg text-warn-text",
          ].join(" ")}
        >
          <AlertTriangle size={20} />
        </span>
        <p className="text-sm leading-relaxed text-brand-dark/80">{message}</p>
      </div>
    </Modal>
  );
}
