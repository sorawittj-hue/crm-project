import { createContext, useContext, useState, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { CheckCircle2, AlertCircle, X, Info, AlertTriangle } from 'lucide-react';
import { cn } from '../../lib/utils';

const ToastContext = createContext(null);

const icons = {
  success: CheckCircle2,
  error:   AlertCircle,
  warning: AlertTriangle,
  info:    Info,
};

const tones = { success: 'text-good', error: 'text-bad', warning: 'text-warn', info: 'text-brand-ink' };

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const reduceMotion = useReducedMotion();

  // `options` is a duration in ms, or { duration, action: { label, onClick } }
  const addToast = useCallback((message, type = 'info', options) => {
    const { duration = 4500, action } = typeof options === 'object' && options ? options : { duration: options };
    const id = Math.random().toString(36).slice(2, 11);
    setToasts((prev) => [...prev, { id, message, type, action }].slice(-4));
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const success = useCallback((msg, options) => addToast(msg, 'success', options), [addToast]);
  const error   = useCallback((msg, options) => addToast(msg, 'error', options), [addToast]);
  const warning = useCallback((msg, options) => addToast(msg, 'warning', options), [addToast]);
  const info    = useCallback((msg, options) => addToast(msg, 'info', options), [addToast]);

  return (
    <ToastContext.Provider value={{ success, error, warning, info, addToast, removeToast }}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions text"
        className="pointer-events-none fixed right-4 top-4 z-[9999] w-[calc(100%-2rem)] max-w-sm space-y-2 lg:bottom-6 lg:left-[256px] lg:right-auto lg:top-auto"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => {
            const Icon = icons[toast.type] || Info;
            return (
              <motion.div
                key={toast.id}
                layout={!reduceMotion}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-surface py-3 pl-4 pr-2 shadow-pop"
                role={toast.type === 'error' ? 'alert' : 'status'}
              >
                <Icon size={18} className={cn('mt-px shrink-0', tones[toast.type] || tones.info)} />
                <p className="min-w-0 flex-1 break-words text-sm leading-relaxed text-ink">{toast.message}</p>
                {toast.action && (
                  <button type="button" onClick={() => { removeToast(toast.id); toast.action.onClick(); }} className="-my-0.5 shrink-0 rounded-md px-2 py-0.5 text-sm font-semibold text-brand-ink hover:bg-brand-soft">
                    {toast.action.label}
                  </button>
                )}
                <button type="button" aria-label="ปิดการแจ้งเตือน" onClick={() => removeToast(toast.id)} className="icon-btn -my-1.5 h-8 w-8 shrink-0">
                  <X size={14} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}
