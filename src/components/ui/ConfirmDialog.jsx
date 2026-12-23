import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from './Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from './Dialog';

/**
 * Asks before something that is hard to undo.
 * Waits for `onConfirm`; when it throws, the dialog stays open so the person can retry.
 */
export default function ConfirmDialog({
  open,
  onOpenChange,
  title = 'ยืนยันการดำเนินการ',
  description = 'เมื่อทำแล้วจะย้อนกลับไม่ได้',
  confirmLabel = 'ยืนยัน',
  cancelLabel = 'ยกเลิก',
  variant = 'danger',
  onConfirm,
  isLoading = false,
}) {
  const [working, setWorking] = useState(false);
  const busy = working || isLoading;

  const confirm = async () => {
    setWorking(true);
    try {
      await onConfirm?.();
      onOpenChange(false);
    } catch {
      // The action reports its own error
    } finally {
      setWorking(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)} className="max-w-md">
      <DialogContent showCloseButton={false} role="alertdialog" className="p-5 md:p-6">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-2 text-sm leading-relaxed text-ink-2">{description}</DialogDescription>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>{cancelLabel}</Button>
          <Button variant={variant === 'danger' ? 'destructive' : 'default'} onClick={confirm} disabled={busy}>
            {busy && <Loader2 size={16} className="animate-spin" />} {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
