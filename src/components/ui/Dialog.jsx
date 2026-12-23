import { createContext, useContext, useEffect, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

const DialogContext = createContext({ open: false, className: '', placement: 'center' });
const EXIT_DURATION_MS = 220;

function Dialog({ open = false, onOpenChange, children, className = '', placement = 'center' }) {
  return (
    <DialogContext.Provider value={{ open, className, placement }}>
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        {children}
      </DialogPrimitive.Root>
    </DialogContext.Provider>
  );
}

function DialogContent({ className = '', children, showCloseButton = true, ...props }) {
  const { open, className: dialogClassName, placement } = useContext(DialogContext);
  const shouldReduceMotion = useReducedMotion();
  const [isMounted, setIsMounted] = useState(open);

  useEffect(() => {
    if (open) {
      setIsMounted(true);
      return undefined;
    }

    if (!isMounted) return undefined;

    const timeoutId = window.setTimeout(() => setIsMounted(false), EXIT_DURATION_MS);
    return () => window.clearTimeout(timeoutId);
  }, [isMounted, open]);

  if (!isMounted) return null;

  const overlayMotion = shouldReduceMotion
    ? { initial: false, animate: { opacity: open ? 1 : 0 }, transition: { duration: 0.12 } }
    : { initial: { opacity: 0 }, animate: { opacity: open ? 1 : 0 }, transition: { duration: open ? 0.22 : 0.18 } };
  const panelMotion = placement === 'right'
    ? shouldReduceMotion
      ? { initial: false, animate: { x: open ? 0 : '100%' }, transition: { duration: 0.12 } }
      : {
          initial: { x: '100%' },
          animate: { x: open ? 0 : '100%' },
          transition: open
            ? { type: 'spring', damping: 30, stiffness: 260, mass: 0.9 }
            : { duration: 0.18, ease: 'easeIn' },
        }
    : shouldReduceMotion
      ? { initial: false, animate: { opacity: open ? 1 : 0 }, transition: { duration: 0.12 } }
      : {
        initial: { opacity: 0, scale: 0.96, y: 18 },
        animate: { opacity: open ? 1 : 0, scale: open ? 1 : 0.98, y: open ? 0 : 10 },
        transition: open
          ? { type: 'spring', damping: 27, stiffness: 330, mass: 0.8 }
          : { duration: 0.16, ease: 'easeOut' },
      };

  return (
    <DialogPrimitive.Portal forceMount>
      <DialogPrimitive.Overlay forceMount asChild>
        <motion.div
          {...overlayMotion}
          aria-hidden="true"
          className="fixed inset-0 z-[100] bg-black/45"
        />
      </DialogPrimitive.Overlay>

      <DialogPrimitive.Content
        forceMount
        asChild
        aria-modal="true"
        aria-label="หน้าต่างโต้ตอบ"
        {...props}
      >
        <motion.div
          {...panelMotion}
          style={{ pointerEvents: open ? 'auto' : 'none' }}
          className={cn(
            'fixed inset-0 z-[101] flex overflow-y-auto overscroll-contain outline-none',
            placement === 'right' ? 'justify-end p-0' : 'items-center justify-center p-3 sm:p-6'
          )}
        >
          <div
            className={cn(
              'relative isolate w-full border border-line bg-surface text-ink shadow-pop',
              placement === 'right'
                ? 'h-dvh max-h-none max-w-xl overflow-hidden rounded-l-2xl rounded-r-none border-y-0 border-r-0'
                : 'max-h-[90dvh] max-w-lg overflow-y-auto rounded-2xl',
              dialogClassName,
              className
            )}
          >
            <div className={cn('relative z-[1]', placement === 'right' && 'h-full')}>{children}</div>
            {showCloseButton && (
              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  className="icon-btn absolute right-3 top-3 z-30"
                  aria-label="ปิดหน้าต่าง"
                >
                  <X className="h-4 w-4" />
                </button>
              </DialogPrimitive.Close>
            )}
          </div>
        </motion.div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

const DialogHeader = ({ className, ...props }) => (
  <div className={cn('mb-5 flex flex-col space-y-1.5', className)} {...props} />
);

const DialogTitle = ({ className, ...props }) => (
  <DialogPrimitive.Title
    className={cn('text-lg font-semibold text-ink', className)}
    {...props}
  />
);

const DialogDescription = ({ className, ...props }) => (
  <DialogPrimitive.Description
    className={cn('text-sm text-ink-3', className)}
    {...props}
  />
);

const DialogFooter = ({ className, ...props }) => (
  <div className={cn('mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end', className)} {...props} />
);

export { Dialog, DialogHeader, DialogFooter, DialogTitle, DialogDescription, DialogContent };
