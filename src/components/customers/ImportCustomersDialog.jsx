import { useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useImportCustomers } from '../../hooks/useImportCustomers';
import { csvToCustomers } from '../../utils/csv';
import { downloadCsv } from '../../utils/exportUtils';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';

const MAX_BYTES = 5 * 1024 * 1024;
const TEMPLATE = [{ 'ชื่อลูกค้า': 'คุณสมชาย ใจดี', 'บริษัท': 'บริษัท ตัวอย่าง จำกัด', 'อีเมล': 'somchai@example.com', 'เบอร์โทร': '0812345678', 'อุตสาหกรรม': 'การผลิต', 'ระดับ': 'Silver', 'บันทึก': '' }];

async function readText(file) {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Excel on a Thai Windows machine saves CSV as windows-874
    return new TextDecoder('windows-874').decode(bytes);
  }
}

function ImportForm({ existing, onClose }) {
  const [file, setFile] = useState(null);
  const [parsed, setParsed] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState(0);
  const importCustomers = useImportCustomers();
  const { guard } = useAccessGuard();
  const busy = importCustomers.isPending;
  const rows = parsed?.customers || [];
  const skipped = parsed && [
    parsed.duplicates && `มีอยู่แล้ว ${parsed.duplicates} ราย`,
    parsed.unnamed && `ไม่มีชื่อ ${parsed.unnamed} แถว`,
  ].filter(Boolean).join(' · ');

  const choose = async (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    setError('');
    setParsed(null);
    setFile(picked);
    if (picked.size > MAX_BYTES) return setError('ไฟล์ใหญ่เกิน 5 MB แบ่งเป็นหลายไฟล์แล้วลองใหม่');
    const result = csvToCustomers(await readText(picked), existing);
    if (result.error) return setError('ไม่พบคอลัมน์ "ชื่อลูกค้า" หรือ "บริษัท" ในแถวแรกของไฟล์');
    return setParsed(result);
  };

  const save = () => guard(async () => {
    const { failed } = await importCustomers.mutateAsync({ customers: rows, onProgress: setDone });
    if (!failed.length) return onClose();
    setDone(0);
    // Keep only what still needs saving, so a retry adds no duplicates
    return setParsed({ customers: failed.map((f) => f.item), duplicates: 0, unnamed: 0, badEmails: 0 });
  });

  return (
    <>
      <DialogTitle>นำเข้าลูกค้า</DialogTitle>
      <DialogDescription className="mt-1">
        ใช้ไฟล์ CSV ที่มีคอลัมน์ชื่อลูกค้าหรือบริษัท{' '}
        <button type="button" className="font-medium text-brand hover:underline" onClick={() => downloadCsv(TEMPLATE, 'nova-customers-template')}>ดาวน์โหลดไฟล์ตัวอย่าง</button>
      </DialogDescription>

      <label className="mt-5 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-5 hover:bg-sunken focus-within:outline focus-within:outline-2 focus-within:outline-brand">
        <Upload size={20} className="shrink-0 text-ink-3" />
        <span className="min-w-0 truncate text-sm text-ink">{file ? file.name : 'เลือกไฟล์ CSV'}</span>
        <input type="file" accept=".csv,text/csv" className="sr-only" onChange={choose} disabled={busy} />
      </label>
      {error && <p role="alert" className="mt-3 text-[13px] text-bad">{error}</p>}

      {parsed && (
        <div className="mt-4">
          <p className="text-sm font-medium text-ink">{rows.length ? `พร้อมนำเข้า ${rows.length} ราย` : 'ไม่มีลูกค้าใหม่ในไฟล์นี้'}</p>
          {skipped && <p className="mt-0.5 text-[13px] text-ink-3">ข้าม: {skipped}</p>}
          {parsed.badEmails > 0 && <p className="mt-0.5 text-[13px] text-warn">อีเมลผิดรูปแบบ {parsed.badEmails} ราย จะนำเข้าโดยเว้นอีเมลไว้</p>}
          {rows.length > 0 && (
            <ul className="mt-3 max-h-56 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {rows.slice(0, 50).map((c, i) => (
                <li key={i} className="px-3 py-2 text-sm">
                  <p className="truncate text-ink">{c.company || c.name}</p>
                  <p className="truncate text-[13px] text-ink-3">{[c.company && c.name, c.phone, c.email].filter(Boolean).join(' · ') || 'ไม่มีข้อมูลติดต่อ'}</p>
                </li>
              ))}
              {rows.length > 50 && <li className="px-3 py-2 text-[13px] text-ink-3">และอีก {rows.length - 50} ราย</li>}
            </ul>
          )}
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>ยกเลิก</Button>
        <Button onClick={save} disabled={!rows.length || busy}>
          {busy && <Loader2 size={15} className="animate-spin" />}
          {busy ? `กำลังนำเข้า ${done}/${rows.length}` : rows.length ? `นำเข้า ${rows.length} ราย` : 'นำเข้า'}
        </Button>
      </DialogFooter>
    </>
  );
}

export default function ImportCustomersDialog({ open, onOpenChange, existing }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-lg">
      <DialogContent className="p-5 md:p-6">
        {open && <ImportForm existing={existing} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
