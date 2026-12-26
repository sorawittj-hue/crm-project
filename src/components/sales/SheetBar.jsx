import { useState } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { ClipboardCopy, FileSpreadsheet, FolderOpen, Loader2, MoreHorizontal, RefreshCw, Unlink } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useAuth } from '../../hooks/useAuth';
import { formatThaiDateTime } from '../../lib/formatters';
import { cn } from '../../lib/utils';
import { allowLinkedFile, readLinkedFile, unlinkSheetFile, useSheetFile } from '../../services/sheetFile';
import { Button } from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import { useToast } from '../ui/Toast';
import PipelineCopyDialog from './PipelineCopyDialog';

const ITEM = 'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-ink outline-none data-[highlighted]:bg-sunken';

/** Where the figures on the page come from, and whether this computer keeps them up to date. */
export default function SheetBar({ fileName, readAt, year, person, onPick }) {
  const { user } = useAuth();
  const { guard } = useAccessGuard();
  const { success, error } = useToast();
  const link = useSheetFile();
  const [dialog, setDialog] = useState(null);

  const otherYear = link.status === 'ready' && link.year && link.year !== year;
  const note = link.status === 'problem' ? link.problem
    : link.status === 'ask' ? 'เบราว์เซอร์ขอให้กดอนุญาตก่อนอ่านไฟล์ต่อ'
      : otherYear ? `ไฟล์ที่เชื่อมบนเครื่องนี้เป็นยอดปี ${link.year + 543}`
        : link.status === 'ready' ? 'เครื่องนี้อ่านยอดใหม่ให้เองทุกนาที'
          : 'เครื่องนี้ไม่ได้เชื่อมไฟล์ จึงแสดงยอดที่อ่านไว้ล่าสุด';

  const unlink = async () => {
    try {
      await unlinkSheetFile(user.id);
      success('เลิกใช้ยอดจากไฟล์แล้ว');
    } catch (err) {
      console.error('Unable to stop using the sales file:', err);
      error('ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง');
      throw err;
    }
  };

  return (
    <section className="card flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3" aria-label="ไฟล์ยอดขาย">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-good-soft text-good"><FileSpreadsheet size={18} /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">{fileName}</p>
        <p className={cn('text-[13px]', link.status === 'problem' ? 'text-bad' : link.status === 'ask' ? 'text-warn' : 'text-ink-3')}>
          อ่านล่าสุด {formatThaiDateTime(readAt)} · {note}
        </p>
      </div>
      {link.status === 'ask' && <Button size="sm" onClick={() => allowLinkedFile(user.id)}>อนุญาตให้อ่าน</Button>}
      {(link.status === 'ready' || link.status === 'problem') && (
        <Button variant="outline" size="sm" disabled={link.reading} onClick={() => guard(() => readLinkedFile(user.id, { always: true }))}>
          {link.reading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} อ่านเดี๋ยวนี้
        </Button>
      )}
      {link.status === 'problem' && <Button size="sm" onClick={onPick}><FolderOpen size={15} /> เลือกไฟล์</Button>}
      <Menu.Root>
        <Menu.Trigger aria-label="ตัวเลือกของไฟล์ยอดขาย" className="icon-btn"><MoreHorizontal size={18} /></Menu.Trigger>
        <Menu.Portal>
          <Menu.Content align="end" sideOffset={6} className="z-50 w-60 rounded-xl border border-line bg-surface p-1.5 shadow-pop">
            <Menu.Item className={ITEM} onSelect={onPick}><FolderOpen size={16} className="text-ink-3" /> {link.status === 'none' ? 'เชื่อมไฟล์บนเครื่องนี้' : 'เลือกไฟล์อื่น'}</Menu.Item>
            <Menu.Item className={ITEM} onSelect={() => setDialog('copy')}><ClipboardCopy size={16} className="text-ink-3" /> คัดลอกดีลไปวางในไฟล์</Menu.Item>
            <Menu.Item className={ITEM} onSelect={() => setDialog('unlink')}><Unlink size={16} className="text-ink-3" /> เลิกใช้ยอดจากไฟล์</Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>

      <PipelineCopyDialog open={dialog === 'copy'} onOpenChange={(open) => setDialog(open ? 'copy' : null)} person={person} />
      <ConfirmDialog
        open={dialog === 'unlink'}
        onOpenChange={(open) => setDialog(open ? 'unlink' : null)}
        title="เลิกใช้ยอดจากไฟล์"
        description="แอพจะกลับไปใช้ยอดเดิมก่อนเชื่อมไฟล์ในทุกเครื่อง และลบยอดจากไฟล์กับประวัติรายวันที่เก็บไว้ในแอพ ไฟล์ Excel ไม่ถูกแตะ"
        confirmLabel="เลิกใช้"
        onConfirm={unlink}
      />
    </section>
  );
}

/** Shown on every page when the browser needs a click before the file can be read again. */
export function SheetPermissionBanner() {
  const { user } = useAuth();
  const status = useSheetFile((s) => s.status);
  if (status !== 'ask') return null;
  return (
    <div role="status" className="mb-4 flex items-center gap-3 rounded-xl bg-warn-soft px-4 py-2 text-[13px] text-ink">
      <p className="min-w-0 flex-1">กดอนุญาตเพื่อให้แอพอ่านไฟล์ยอดขายต่อ ยอดจะได้เป็นปัจจุบัน</p>
      <Button size="xs" onClick={() => allowLinkedFile(user.id)}>อนุญาตให้อ่าน</Button>
    </div>
  );
}
