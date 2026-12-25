import { useState, useRef, createContext, useContext, useCallback } from 'react';
import { toastMs } from '../utils/toast';

const ToastContext = createContext(null);

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const lastId = useRef(0);

  const addToast = useCallback((message, type = 'success') => {
    const id = ++lastId.current;   // not the clock: two messages in the same instant would leave together
    setToasts(prev => [...prev, { id, message, type, exiting: false }]);
    setTimeout(() => {
      setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 150);
    }, toastMs(message, type));
  }, []);

  return (
    <ToastContext.Provider value={addToast}>
      {children}
      <div className="m-toasts" role="status" aria-live="polite">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`m-toast m-toast--${toast.type === 'error' ? 'error' : toast.type === 'success' ? 'success' : 'info'}${toast.exiting ? ' is-exiting' : ''}`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
