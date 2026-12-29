import { useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { readCsvText } from '../../utils/csv';
import { downloadCsv } from '../../utils/exportUtils';
import { Button } from './Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from './Dialog';

const MAX_BYTES = 5 * 1024 * 1024;

function ImportForm({ title, note, unit, template, templateName, columnsError, parse, parseFile, fileTypes = '.csv,text/csv', fileLabel = 'CSV', onSave, describe, onClose }) {
  const [file, setFile] = useState(null);
  const [parsed, setParsed] = useState(null); // { rows, skipped: [text], warnings: [text] }
  const [error, setError] = useState('');
  const [done, setDone] = useState(0);
  const [busy, setBusy] = useState(false);
  const { guard } = useAccessGuard();
  const rows = parsed?.rows || [];

  const choose = async (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    setError('');
    setParsed(null);
    setFile(picked);
    if (picked.size > MAX_BYTES) return setError('ไฟล์ใหญ่เกิน 5 MB แบ่งเป็นหลายไฟล์แล้วลองใหม่');
    let result;
    try {
      result = parseFile ? await parseFile(picked) : parse(await readCsvText(picked));
    } catch (err) {
      return setError(err.message);
    }
    return result.error ? setError(columnsError) : setParsed(result);
  };

  const save = () => guard(async () => {
    setBusy(true);
    try {
      const failed = await onSave(rows, setDone);
      if (!failed?.length) return onClose();
      // Keep only what still needs saving, so a retry adds no duplicates
      setParsed({ rows: failed, skipped: [], warnings: [] });
    } catch {
      // The hook shows the reason; the rows stay for another try
    }
    setDone(0);
    return setBusy(false);
  });

  return (
    <>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription className="mt-1">
        {note}{' '}
        <button type="button" className="link" onClick={() => downloadCsv(template, templateName)}>ดาวน์โหลดไฟล์ตัวอย่าง</button>
      </DialogDescription>

      <label className="mt-5 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-5 hover:bg-sunken focus-within:outline focus-within:outline-2 focus-within:outline-brand-ink">
        <Upload size={20} className="shrink-0 text-ink-3" />
        <span className="min-w-0 truncate text-sm text-ink">{file ? file.name : `เลือกไฟล์ ${fileLabel}`}</span>
        <input type="file" accept={fileTypes} className="sr-only" onChange={choose} disabled={busy} />
      </label>
      {error && <p role="alert" className="mt-3 text-[13px] text-bad">{error}</p>}

      {parsed && (
        <div className="mt-4">
          <p className="text-sm font-medium text-ink">{rows.length ? `พร้อมนำเข้า ${rows.length} ${unit}` : 'ไม่มีรายการใหม่ในไฟล์นี้'}</p>
          {parsed.skipped.length > 0 && <p className="mt-0.5 text-[13px] text-ink-3">ข้าม: {parsed.skipped.join(' · ')}</p>}
          {parsed.warnings.map((text) => <p key={text} className="mt-0.5 text-[13px] text-warn">{text}</p>)}
          {rows.length > 0 && (
            <ul className="mt-3 max-h-56 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {rows.slice(0, 50).map((row, i) => {
                const [name, detail] = describe(row);
                return (
                  <li key={i} className="px-3 py-2 text-sm">
                    <p className="truncate text-ink">{name}</p>
                    <p className="truncate text-[13px] text-ink-3">{detail}</p>
                  </li>
                );
              })}
              {rows.length > 50 && <li className="px-3 py-2 text-[13px] text-ink-3">และอีก {rows.length - 50} {unit}</li>}
            </ul>
          )}
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>ยกเลิก</Button>
        <Button onClick={save} disabled={!rows.length || busy}>
          {busy && <Loader2 size={15} className="animate-spin" />}
          {busy ? `กำลังนำเข้า${done ? ` ${done}/${rows.length}` : ''}` : rows.length ? `นำเข้า ${rows.length} ${unit}` : 'นำเข้า'}
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * Reads a CSV file, shows what will be added, then saves it.
 * `parse(text)` returns { rows, skipped, warnings } or { error }; `onSave(rows, onProgress)` returns the rows that failed.
 * For other kinds of file give `parseFile(file)` instead of `parse`, with `fileTypes` and `fileLabel`; an error it throws is shown.
 */
export default function CsvImportDialog({ open, onOpenChange, ...form }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-lg">
      <DialogContent className="p-5 md:p-6">
        {open && <ImportForm {...form} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
