import { useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { DEFAULT_STAGE_PROBABILITY } from '../../utils/salesIntelligence';
import { Button } from '../ui/Button';
import Field from '../ui/Field';
import MoneyInput from '../ui/MoneyInput';

/** Deals read by AI, to be checked and corrected before anything is saved. */
export default function DealDraftReview({ drafts, onSave, onRestart }) {
  const [rows, setRows] = useState(drafts);
  const [saving, setSaving] = useState(false);
  const set = (i, key) => (e) => setRows((all) => all.map((row, n) => (n === i ? { ...row, [key]: e.target.value } : row)));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(rows.map((row) => ({
        title: row.title.trim() || row.company.trim(),
        company: row.company.trim(),
        contact: row.contact.trim(),
        value: Number(row.value) || 0,
        expected_close_date: row.expected_close_date || null,
        stage: row.stage,
        probability: DEFAULT_STAGE_PROBABILITY[row.stage],
      })));
    } catch {
      setSaving(false); // The hook shows the error; the corrections stay
    }
  };

  return (
    <form onSubmit={save} className="mt-5 space-y-4">
      <p className="text-sm text-ink-2">AI อาจอ่านผิดได้ ตรวจแล้วค่อยบันทึก</p>
      {rows.map((row, i) => (
        <fieldset key={row.key} className="rounded-xl border border-line p-4">
          {rows.length > 1 && (
            <div className="mb-3 flex items-center justify-between gap-2 text-[13px] text-ink-3">
              <span className="truncate">{row.source}</span>
              <button type="button" className="icon-btn" aria-label={`ไม่เอา ${row.source}`} onClick={() => setRows((all) => all.filter((_, n) => n !== i))}><Trash2 size={15} /></button>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="บริษัท" required value={row.company} onChange={set(i, 'company')} />
            <Field label="ชื่อดีล" value={row.title} onChange={set(i, 'title')} />
            <Field label="มูลค่า (บาท)" as={MoneyInput} value={row.value} onChange={set(i, 'value')} />
            <Field label="คาดว่าจะปิด" type="date" value={row.expected_close_date} onChange={set(i, 'expected_close_date')} />
            <Field label="ผู้ติดต่อ" value={row.contact} onChange={set(i, 'contact')} />
          </div>
        </fieldset>
      ))}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onRestart}>เริ่มใหม่</Button>
        <Button type="submit" disabled={saving || !rows.length}>{saving && <Loader2 size={15} className="animate-spin" />} สร้าง {rows.length} ดีล</Button>
      </div>
    </form>
  );
}
