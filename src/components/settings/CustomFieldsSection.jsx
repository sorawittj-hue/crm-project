import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { addCustomField, loadCustomFields, saveCustomFields } from '../../utils/customFields';
import { Button } from '../ui/Button';
import Field from '../ui/Field';
import { Section } from './parts';

const TYPES = [['text', 'ข้อความ'], ['number', 'ตัวเลข'], ['date', 'วันที่']];

export function CustomFieldsSection() {
  const [fields, setFields] = useState(loadCustomFields);
  const [label, setLabel] = useState('');
  const [type, setType] = useState('text');
  const store = (next) => { setFields(next); saveCustomFields(next); };

  const add = (e) => {
    e.preventDefault();
    if (!label.trim()) return;
    store(addCustomField(fields, label, type));
    setLabel('');
  };

  return (
    <Section title="ข้อมูลเพิ่มเติมในดีล" note="ช่องที่เพิ่มจะขึ้นในหน้ารายละเอียดดีล มีผลเฉพาะเบราว์เซอร์นี้">
      {fields.length > 0 && (
        <ul className="mb-4 divide-y divide-line border-y border-line">
          {fields.map((f) => (
            <li key={f.key} className="flex items-center gap-3 py-2">
              <span className="flex-1 text-sm text-ink">{f.label}</span>
              <span className="text-[13px] text-ink-3">{(TYPES.find(([id]) => id === f.type) || TYPES[0])[1]}</span>
              <button type="button" className="icon-btn hover:text-bad" aria-label={`ลบช่อง ${f.label}`} onClick={() => store(fields.filter((x) => x.key !== f.key))}><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <Field label="ชื่อช่อง" placeholder="เช่น เลขที่ใบเสนอราคา" className="min-w-[180px] flex-1" value={label} onChange={(e) => setLabel(e.target.value)} />
        <Field as="select" label="ชนิด" className="w-32" value={type} onChange={(e) => setType(e.target.value)}>
          {TYPES.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
        </Field>
        <Button type="submit" variant="outline" disabled={!label.trim()}><Plus size={15} /> เพิ่ม</Button>
      </form>
    </Section>
  );
}
