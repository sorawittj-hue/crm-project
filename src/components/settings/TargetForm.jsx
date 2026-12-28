import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '../ui/Button';
import MoneyInput from '../ui/MoneyInput';
import { formatFullCurrency } from '../../lib/formatters';

/** Shows a monthly target and lets it be edited in place. `onSave` resolves when stored. */
export default function TargetForm({ value, label, onSave }) {
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);

  if (draft === null) {
    return (
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-ink-3">{label}</p>
          {value > 0 ? <p className="number-display text-3xl text-ink">{formatFullCurrency(value)}</p> : <p className="text-sm text-ink">ยังไม่ได้ตั้ง</p>}
          {value > 0 && <p className="mt-0.5 text-[13px] text-ink-3">ทั้งปี {formatFullCurrency(value * 12)}</p>}
        </div>
        <Button variant="outline" size="sm" onClick={() => setDraft(value ? String(value) : '')}>{value > 0 ? 'แก้เป้า' : 'ตั้งเป้า'}</Button>
      </div>
    );
  }

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(Number(draft) || 0);
      setDraft(null);
    } catch {
      // The hook shows the error; keep what was typed
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-2">
      <label className="min-w-[200px] flex-1 text-[13px] font-medium text-ink-2">
        {label} (บาท)
        <MoneyInput autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} className="field mt-1.5 h-10 tabular-nums" />
      </label>
      <Button variant="ghost" onClick={() => setDraft(null)} disabled={saving}>ยกเลิก</Button>
      <Button type="submit" disabled={saving}>{saving && <Loader2 size={15} className="animate-spin" />} บันทึก</Button>
    </form>
  );
}
