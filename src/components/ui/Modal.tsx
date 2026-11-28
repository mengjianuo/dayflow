import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function Modal({
  open,
  onClose,
  kicker,
  title,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  kicker?: string;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="df-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`df-modal ${wide ? 'df-modal--wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="df-modal__head">
          <div>
            {kicker ? <span className="df-modal__kicker">{kicker}</span> : null}
            <h2 className="df-modal__title">{title}</h2>
          </div>
          <button type="button" className="df-modal__close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </header>
        <div className="df-modal__body">{children}</div>
        {footer ? <footer className="df-modal__foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
}
