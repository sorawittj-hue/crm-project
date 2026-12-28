import { createContext, forwardRef, useContext, useState, useCallback, useEffect } from 'react';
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

/** One message. The time to read it stops while it is pointed at or has the keyboard. */
const ToastCard = forwardRef(function ToastCard({ toast, reduceMotion, onRemove }, ref) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held || !(toast.duration > 0)) return undefined;
    const timer = setTimeout(() => onRemove(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [held, toast, onRemove]);

  const Icon = icons[toast.type] || Info;
  return (
    <motion.div
      ref={ref}
      layout={!reduceMotion}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="pointer-events-auto flex items-center gap-3 rounded-xl border border-line bg-surface py-1.5 pl-4 pr-1.5 shadow-pop"
      role={toast.type === 'error' ? 'alert' : 'status'}
    >
      <Icon size={18} className={cn('shrink-0', tones[toast.type] || tones.info)} />
      <p className="min-w-0 flex-1 break-words py-1.5 text-sm leading-relaxed text-ink">{toast.message}</p>
      {toast.action && (
        <button type="button" onClick={() => { onRemove(toast.id); toast.action.onClick(); }} className="h-9 shrink-0 rounded-lg px-3 text-sm font-semibold text-brand-ink hover:bg-brand-soft touch:h-11">
          {toast.action.label}
        </button>
      )}
      <button type="button" aria-label="ปิดการแจ้งเตือน" onClick={() => onRemove(toast.id)} className="icon-btn">
        <X size={14} />
      </button>
    </motion.div>
  );
});

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const reduceMotion = useReducedMotion();

  // `options` is a duration in ms, or { duration, action: { label, onClick } }
  const addToast = useCallback((message, type = 'info', options) => {
    // A problem stays until it is closed, or until something works again
    const { duration = type === 'error' ? 0 : 4500, action } = typeof options === 'object' && options ? options : { duration: options };
    const id = Math.random().toString(36).slice(2, 11);
    setToasts((prev) => [
      ...prev.filter((t) => t.message !== message && !(type === 'success' && t.type === 'error')),
      { id, message, type, action, duration },
    ].slice(-4));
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
          {toasts.map((toast) => <ToastCard key={toast.id} toast={toast} reduceMotion={reduceMotion} onRemove={removeToast} />)}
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
