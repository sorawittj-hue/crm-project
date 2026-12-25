import { useState } from 'react';
import { Building2, KanbanSquare, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useTrash, useTrashAction } from '../../hooks/useTrash';
import { formatCurrency, formatThaiDateTime } from '../../lib/formatters';
import { Button } from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import { Section } from './parts';

/** Deleted deals and customers. They stay here until restored or removed for good. */
export function TrashSection() {
  const { guard } = useAccessGuard();
  const { data: items = [], isLoading, isError, refetch } = useTrash();
  const action = useTrashAction();
  const [removing, setRemoving] = useState(null); // items waiting for confirmation

  return (
    <Section
      title="ถังขยะ"
      note="ดีลและลูกค้าที่ลบไป เก็บไว้จนกว่าจะลบถาวร"
      action={items.length > 1 && <Button variant="ghost" size="sm" className="text-bad" onClick={() => guard(() => setRemoving(items))}>ลบถาวรทั้งหมด</Button>}
    >
      {isLoading && <Loader2 className="mx-auto my-6 animate-spin text-ink-3" size={20} />}
      {isError && <p className="text-sm text-bad">โหลดถังขยะไม่ได้ <button type="button" className="font-medium underline" onClick={() => refetch()}>ลองใหม่</button></p>}
      {!isLoading && !isError && !items.length && <p className="text-sm text-ink-3">ถังขยะว่าง</p>}
      {items.length > 0 && (
        <ul className="divide-y divide-line">
          {items.map((item) => {
            const Icon = item.kind === 'deal' ? KanbanSquare : Building2;
            return (
              <li key={`${item.kind}-${item.id}`} className="flex items-center gap-3 py-2.5">
                <Icon size={17} className="shrink-0 text-ink-3" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{item.name || 'ไม่มีชื่อ'}</span>
                  <span className="block truncate text-[13px] text-ink-3">{[item.kind === 'deal' ? 'ดีล' : 'ลูกค้า', item.detail, item.value > 0 && formatCurrency(item.value), `ลบเมื่อ ${formatThaiDateTime(item.deletedAt)}`].filter(Boolean).join(' · ')}</span>
                </span>
                <Button variant="outline" size="sm" disabled={action.isPending} onClick={() => guard(() => action.mutate({ action: 'restore', items: [item] }))}><RotateCcw size={14} /> กู้คืน</Button>
                <button type="button" className="icon-btn hover:text-bad" aria-label={`ลบ ${item.name} ถาวร`} disabled={action.isPending} onClick={() => guard(() => setRemoving([item]))}><Trash2 size={15} /></button>
              </li>
            );
          })}
        </ul>
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={removing?.length > 1 ? `ลบถาวร ${removing.length} รายการ?` : `ลบ "${removing?.[0]?.name || ''}" ถาวร?`}
        description="ลบแล้วกู้คืนไม่ได้"
        confirmLabel="ลบถาวร"
        onConfirm={() => action.mutateAsync({ action: 'purge', items: removing })}
      />
    </Section>
  );
}
