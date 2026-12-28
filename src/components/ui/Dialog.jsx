import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { motion, useDragControls, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { openLayer } from '../../lib/backButton';
import { cn } from '../../lib/utils';
import { Button } from './Button';

const DialogContext = createContext({ open: false, className: '', placement: 'center' });
const EXIT_DURATION_MS = 220;
const KEYBOARD_MIN_HEIGHT = 120;

const valueOf = (field) => (field.type === 'checkbox' || field.type === 'radio' ? String(field.checked) : field.value);

/** What was in each field when the person first went to it, to know if anything is typed but not saved. */
class Typed {
  before = new Map();
  remember = (field) => {
    if (field.matches?.('input, select, textarea') && !this.before.has(field)) this.before.set(field, valueOf(field));
  };
  // The form may empty itself once it is stored, so its fields start over the next time they are used
  forget = (form) => this.before.forEach((_, field) => form.contains(field) && this.before.delete(field));
  get unsaved() {
    return [...this.before].some(([field, was]) => field.isConnected && valueOf(field) !== was);
  }
}

/**
 * `placement`: 'center', 'right' (a full-height panel) or 'top' (search). On a phone a centred dialog
 * comes up from the bottom edge, within reach of a thumb.
 * `confirmClose` asks before Escape, the backdrop or the back button throws away what was typed.
 */
function Dialog({ open = false, onOpenChange, children, className = '', placement = 'center', confirmClose = false }) {
  const [typed] = useState(() => new Typed());
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (open) return;
    typed.before.clear();
    setAsking(false);
  }, [open, typed]);

  const close = useCallback(() => {
    if (confirmClose && typed.unsaved) setAsking(true);
    else onOpenChange?.(false);
  }, [confirmClose, onOpenChange, typed]);

  const context = useMemo(() => ({
    open, className, placement, typed, close, asking,
    keep: () => setAsking(false),
    discard: () => { setAsking(false); onOpenChange?.(false); },
  }), [open, className, placement, typed, close, asking, onOpenChange]);

  return (
    <DialogContext.Provider value={context}>
      <DialogPrimitive.Root open={open} onOpenChange={(next) => (next ? onOpenChange?.(true) : close())}>
        {children}
      </DialogPrimitive.Root>
    </DialogContext.Provider>
  );
}

/** The part of the screen the on-screen keyboard leaves free, or null while there is none. */
function useRoomAboveKeyboard(active) {
  const [room, setRoom] = useState(null);
  useEffect(() => {
    const view = window.visualViewport;
    if (!active || !view) return undefined;
    const update = () => {
      const covered = window.innerHeight - view.height > KEYBOARD_MIN_HEIGHT && view.scale < 1.05;
      setRoom(covered ? { top: view.offsetTop, height: view.height, bottom: 'auto' } : null);
    };
    update();
    view.addEventListener('resize', update);
    view.addEventListener('scroll', update);
    return () => {
      view.removeEventListener('resize', update);
      view.removeEventListener('scroll', update);
      setRoom(null);
    };
  }, [active]);
  return room;
}

function panelMotion({ open, sheet, placement, reduce }) {
  if (reduce) return { initial: false, animate: { opacity: open ? 1 : 0 }, transition: { duration: 0.12 } };
  if (sheet || placement === 'right') {
    const axis = sheet ? 'y' : 'x';
    return {
      initial: { [axis]: '100%' },
      animate: { [axis]: open ? 0 : '100%' },
      transition: open ? { duration: 0.32, ease: [0.16, 1, 0.3, 1] } : { duration: 0.18, ease: 'easeIn' },
    };
  }
  return {
    initial: { opacity: 0, scale: 0.97, y: 12 },
    animate: { opacity: open ? 1 : 0, scale: open ? 1 : 0.98, y: open ? 0 : 8 },
    transition: { duration: open ? 0.22 : 0.15, ease: open ? [0.16, 1, 0.3, 1] : 'easeIn' },
  };
}

/** Covers the dialog, so it cannot be missed and nothing under it can be pressed. */
function DiscardQuestion({ onKeep, onDiscard }) {
  const keep = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    keep.current?.focus();
    return () => before?.isConnected && before.focus();
  }, []);
  return (
    <div className="fixed inset-0 z-[102] flex items-end justify-center bg-black/30 p-3 sm:items-center" onClick={(e) => e.target === e.currentTarget && onKeep()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="discard-title" aria-describedby="discard-text" className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-pop">
        <p id="discard-title" className="text-lg font-semibold text-ink">ยังไม่ได้บันทึก</p>
        <p id="discard-text" className="mt-1 text-sm text-ink-2">ถ้าปิดตอนนี้ ที่พิมพ์ไว้จะหายไป</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" className="text-bad" onClick={onDiscard}>ทิ้งที่พิมพ์ไว้</Button>
          <Button ref={keep} onClick={onKeep}>แก้ต่อ</Button>
        </div>
      </div>
    </div>
  );
}

function DialogContent({ className = '', children, showCloseButton = true, onEscapeKeyDown, ...props }) {
  const { open, className: dialogClassName, placement, typed, close, asking, keep, discard } = useContext(DialogContext);
  const reduce = useReducedMotion();
  const small = useMediaQuery('(max-width: 639px)');
  const touch = useMediaQuery('(pointer: coarse)');
  const sheet = small && placement === 'center';
  const drag = useDragControls();
  const room = useRoomAboveKeyboard(open && touch);
  const [isMounted, setIsMounted] = useState(open);
  const pressedOutside = useRef(false);

  useEffect(() => {
    if (open) {
      setIsMounted(true);
      return undefined;
    }
    if (!isMounted) return undefined;
    const timeoutId = window.setTimeout(() => setIsMounted(false), EXIT_DURATION_MS);
    return () => window.clearTimeout(timeoutId);
  }, [isMounted, open]);

  // `autoFocus` puts the cursor in a field without a focus event
  useEffect(() => { if (open && isMounted) typed.remember(document.activeElement); }, [open, isMounted, typed]);

  const latestClose = useRef(close);
  useEffect(() => { latestClose.current = close; }, [close]);
  useEffect(() => (open && touch ? openLayer(() => latestClose.current()) : undefined), [open, touch]);

  if (!isMounted) return null;
  // The width belongs to the box and everything else to what scrolls in it, so the handle and the close button stay put
  const classes = `${dialogClassName} ${className}`.split(/\s+/);
  const widths = classes.filter((name) => /(^|:)max-w-/.test(name)).join(' ');
  const rest = classes.filter((name) => !/(^|:)max-w-/.test(name)).join(' ');
  const padded = sheet && !classes.includes('p-0');

  return (
    <DialogPrimitive.Portal forceMount>
      <DialogPrimitive.Overlay forceMount asChild>
        <motion.div
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: open ? 1 : 0 }}
          transition={{ duration: open ? 0.2 : 0.16 }}
          aria-hidden="true"
          className="fixed inset-0 z-[100] bg-black/30"
        />
      </DialogPrimitive.Overlay>

      <DialogPrimitive.Content
        forceMount
        aria-modal="true"
        aria-label="หน้าต่างโต้ตอบ"
        {...props}
        onEscapeKeyDown={(event) => {
          if (asking) {
            event.preventDefault();
            keep();
          } else onEscapeKeyDown?.(event);
        }}
        onFocusCapture={(event) => typed.remember(event.target)}
        onBeforeInputCapture={(event) => typed.remember(event.target)}
        onSubmitCapture={(event) => placement === 'right' && typed.forget(event.target)}
        // A press that starts on the text and ends outside is a selection, not a wish to close
        onPointerDown={(event) => { pressedOutside.current = event.target === event.currentTarget; }}
        onClick={(event) => { if (event.target === event.currentTarget && pressedOutside.current) close(); }}
        style={{ pointerEvents: open ? 'auto' : 'none', ...room }}
        className={cn(
          'fixed inset-0 z-[101] flex overflow-hidden outline-none',
          placement === 'right' && 'justify-end',
          placement === 'top' && 'items-start justify-center p-3 sm:pt-[12dvh]',
          placement === 'center' && (sheet ? 'items-end' : 'items-center justify-center p-6'),
        )}
      >
        <motion.div
          {...panelMotion({ open, sheet, placement, reduce })}
          drag={sheet ? 'y' : false}
          dragControls={drag}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 1 }}
          onDragEnd={(_, info) => { if (info.offset.y > 110 || info.velocity.y > 600) close(); }}
          className={cn(
            'relative isolate flex w-full flex-col overflow-hidden border border-line bg-surface text-ink shadow-pop',
            placement === 'right' ? 'h-full max-w-xl border-y-0 border-r-0 sm:rounded-l-2xl' : 'max-h-full max-w-lg rounded-2xl',
            widths,
            sheet && 'max-h-[92%] max-w-none rounded-b-none border-x-0 border-b-0',
          )}
        >
          {sheet && (
            <div aria-hidden="true" onPointerDown={(event) => drag.start(event)} className="absolute inset-x-0 top-0 z-20 flex h-6 touch-none justify-center pt-2">
              <span className="h-1 w-9 rounded-full bg-line-strong" />
            </div>
          )}
          <div
            className={cn(
              'relative z-[1] min-h-0',
              placement === 'right' ? 'h-full' : 'overflow-y-auto overscroll-contain md:[--dialog-pad:1.5rem]',
              rest,
              padded && 'pb-[--dialog-pad]',
            )}
            style={padded ? { '--dialog-pad': 'max(1.25rem, env(safe-area-inset-bottom))' } : undefined}
          >
            {children}
          </div>
          {showCloseButton && (
            <DialogPrimitive.Close asChild>
              <button type="button" className="icon-btn absolute right-3 top-3 z-30 bg-surface" aria-label="ปิดหน้าต่าง">
                <X className="h-4 w-4" />
              </button>
            </DialogPrimitive.Close>
          )}
        </motion.div>
        {asking && <DiscardQuestion onKeep={keep} onDiscard={discard} />}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

const DialogHeader = ({ className, ...props }) => (
  <div className={cn('mb-5 flex flex-col space-y-1.5', className)} {...props} />
);

const DialogTitle = ({ className, ...props }) => (
  <DialogPrimitive.Title className={cn('text-lg font-semibold text-ink', className)} {...props} />
);

const DialogDescription = ({ className, ...props }) => (
  <DialogPrimitive.Description className={cn('text-sm text-ink-3', className)} {...props} />
);

const DialogFooter = ({ className, ...props }) => (
  <div className={cn('mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end', className)} {...props} />
);

export { Dialog, DialogHeader, DialogFooter, DialogTitle, DialogDescription, DialogContent };
