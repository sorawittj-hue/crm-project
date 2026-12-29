import { useState } from 'react';
import { KIND_LABEL } from '../../../utils/ictCheck';
import { Button } from '../../ui/Button';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '../../ui/Dialog';
import Field from '../../ui/Field';
import MoneyInput from '../../ui/MoneyInput';

const KINDS = [...Object.entries(KIND_LABEL), ['other', 'อื่น ๆ']];
const BREAK = '\n   '; // A choice inside a requirement stays on its own indented line

/** Corrects what was read from the TOR, or adds an item it did not find. */
export default function TorItemDialog({ item, onSave, onRemove, onClose }) {
  const [form, setForm] = useState({ name: item.name || '', kind: item.kind || 'desktop', qty: item.qty || 1, unit: item.unit || 'เครื่อง', price: item.price || '', specs: (item.specs || []).map((s) => s.replace(/\n/g, BREAK)).join('\n') });
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const qty = Number(form.qty);
    if (!form.name.trim()) return setError('ใส่ชื่อรายการ');
    if (!(qty > 0)) return setError('จำนวนต้องมากกว่า 0');
    const specs = [];
    form.specs.split('\n').forEach((line) => {
      if (!line.trim()) return;
      if (/^\s{2,}/.test(line) && specs.length) specs[specs.length - 1] += `\n${line.trim()}`;
      else specs.push(line.trim());
    });
    onSave({ name: form.name.trim(), kind: form.kind, qty, unit: form.unit.trim(), price: Number(String(form.price).replace(/,/g, '')) || null, specs });
    return onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} confirmClose className="max-w-xl">
      <DialogContent className="p-5 md:p-6" aria-describedby={undefined}>
        <form onSubmit={submit} className="space-y-4">
          <DialogTitle>{item.id ? 'แก้รายการ' : 'เพิ่มรายการ'}</DialogTitle>
          <Field label="ชื่อรายการ" autoFocus={!item.id} value={form.name} onChange={set('name')} />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.7fr)_minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <Field as="select" label="ประเภท" value={form.kind} onChange={set('kind')}>{KINDS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Field>
            <Field label="จำนวน" type="number" min="1" step="any" inputMode="decimal" value={form.qty} onChange={set('qty')} />
            <Field label="หน่วย" value={form.unit} onChange={set('unit')} />
            <Field as={MoneyInput} label="งบต่อหน่วย รวม VAT" value={form.price} onChange={set('price')} />
          </div>
          <Field as="textarea" rows={10} label="ข้อกำหนด บรรทัดละข้อ" value={form.specs} onChange={set('specs')} hint="เว้นว่างไว้ถ้าอยากใช้ข้อกำหนดของเกณฑ์ ICT" />
          {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
          <DialogFooter>
            {onRemove && <Button variant="ghost" className="text-bad hover:text-bad sm:mr-auto" onClick={() => { onRemove(); onClose(); }}>ลบรายการนี้</Button>}
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button type="submit">บันทึก</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
