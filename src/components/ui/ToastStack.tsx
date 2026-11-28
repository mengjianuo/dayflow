import { useData } from '../../state/DataContext';

export function ToastStack() {
  const { toasts, dismissToast } = useData();
  return (
    <div className="df-toasts" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`df-toast df-toast--${toast.tone}`}>
          <span className="df-toast__mark" />
          <span className="df-toast__msg">{toast.message}</span>
          <button
            type="button"
            className="df-toast__close"
            aria-label="关闭提示"
            onClick={() => dismissToast(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
