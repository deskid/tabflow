import { useId, useLayoutEffect, useRef, useState } from 'react';

export function ConfirmDialog({ title, description, confirmLabel, onConfirm, onClose }: {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const previousFocus = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      queueMicrotask(() => {
        if (previousFocus instanceof HTMLElement && previousFocus !== document.body && previousFocus.isConnected && !previousFocus.matches(':disabled')) previousFocus.focus({ preventScroll: true });
        else (document.querySelector<HTMLElement>('dialog:modal [tabindex="-1"]') ?? document.querySelector<HTMLElement>('main[tabindex="-1"]'))?.focus({ preventScroll: true });
      });
    };
  }, []);

  return <dialog ref={ref} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); if (!busy) onClose(); }}
    className="m-auto w-[calc(100%_-_24px)] max-w-sm max-h-[calc(100dvh-24px)] overflow-y-auto rounded-lg border-hairline border-[var(--border-interactive)] bg-[var(--app-bg)] text-[var(--text-high)] p-4">
    <h2 id={`${id}-title`} className="text-[14px] font-semibold">{title}</h2>
    <p id={`${id}-description`} className="mt-2 text-[13px] text-[var(--text-medium)] break-words leading-relaxed">{description}</p>
    {error && <p role="alert" className="mt-2 text-[12px] text-[var(--danger-text)] break-words">{error}</p>}
    <div className="mt-4 flex justify-end gap-2">
      <button type="button" autoFocus disabled={busy} onClick={onClose} className="min-h-8 px-3 rounded-md border-hairline border-[var(--border-interactive)] text-[13px] hover:bg-[var(--surface)]">取消</button>
      <button type="button" disabled={busy} aria-busy={busy}
        className="min-h-8 px-3 rounded-md bg-[var(--red-11)] hover:bg-[var(--red-12)] text-[var(--red-1)] text-[13px] disabled:opacity-50"
        onClick={async () => {
          setError(''); setBusy(true);
          try { await onConfirm(); onClose(); }
          catch (reason) { setError(reason instanceof Error ? reason.message : '操作失败，请重试。'); }
          finally { setBusy(false); }
        }}>{busy ? '正在处理…' : confirmLabel}</button>
    </div>
  </dialog>;
}
