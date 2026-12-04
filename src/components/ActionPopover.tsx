import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

export function ActionPopover({ anchor, label, onClose, children }: {
  anchor: HTMLElement;
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useLayoutEffect(() => {
    const panel = ref.current!;
    const previousAnchor = anchor.style.getPropertyValue('anchor-name');
    anchor.style.setProperty('anchor-name', `--actions-${id}`);
    panel.style.setProperty('position-anchor', `--actions-${id}`);
    const place = () => {
      if (CSS.supports('position-area: block-end')) return;
      const rect = anchor.getBoundingClientRect();
      const bounds = panel.getBoundingClientRect();
      panel.style.left = `${Math.max(8, Math.min(rect.right - bounds.width, innerWidth - bounds.width - 8))}px`;
      panel.style.top = `${Math.max(8, Math.min(rect.bottom + bounds.height + 4 > innerHeight ? rect.top - bounds.height - 4 : rect.bottom + 4, innerHeight - bounds.height - 8))}px`;
    };
    const dismiss = (event: ToggleEvent) => {
      if (event.newState === 'closed') closeRef.current();
    };
    panel.addEventListener('toggle', dismiss);
    panel.showPopover();
    place();
    panel.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
    window.addEventListener('resize', place);
    return () => {
      panel.removeEventListener('toggle', dismiss);
      window.removeEventListener('resize', place);
      if (panel.contains(document.activeElement)) anchor.focus({ preventScroll: true });
      if (panel.matches(':popover-open')) panel.hidePopover();
      if (previousAnchor) anchor.style.setProperty('anchor-name', previousAnchor);
      else anchor.style.removeProperty('anchor-name');
    };
  }, [anchor, id]);

  return <div ref={ref} popover="auto" role="group" aria-label={label} className="action-popover"
    onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    }}
    onBlur={event => {
      if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== anchor) onClose();
    }}>
    {children}
  </div>;
}
