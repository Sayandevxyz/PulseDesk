import { ModalDialog } from './ModalDialog';

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  onCancel,
  onConfirm,
  loading = false,
}) {
  return (
    <ModalDialog open={open} onClose={onCancel} title={title} maxWidthClass="max-w-md">
      <p className="text-sm leading-relaxed text-[var(--pd-text-muted)]">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          disabled={loading}
          className="pd-btn-secondary"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className="font-mono-ui inline-flex items-center justify-center rounded-[2px] bg-rose-600 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white hover:bg-rose-700 disabled:opacity-50"
        >
          {loading ? 'Deleting...' : confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
}
