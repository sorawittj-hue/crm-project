import { useState } from 'react';
import { loadCustomFields } from '../../../utils/customFields';
import { Button } from '../../ui/Button';
import Field from '../../ui/Field';
import MoneyInput from '../../ui/MoneyInput';

const day = (value) => (value ? String(value).slice(0, 10) : '');
const read = (deal) => ({
  title: deal.title || '',
  description: deal.description || '',
  company: deal.company || '',
  value: String(deal.value ?? ''),
  probability: String(deal.probability ?? ''),
  expected_close_date: day(deal.expected_close_date),
  actual_close_date: day(deal.actual_close_date),
  assigned_to: deal.assigned_to || '',
  is_recurring: Boolean(deal.is_recurring),
  renewal_date: day(deal.renewal_date),
  contact: deal.contact || '',
  contact_phone: deal.contact_phone || '',
  contact_email: deal.contact_email || '',
});

export default function EditTab({ deal, teamMembers, onUpdate, onDone }) {
  const [form, setForm] = useState(() => read(deal));
  const [custom, setCustom] = useState(() => ({ ...(deal.metadata?.custom_fields || {}) }));
  const [saving, setSaving] = useState(false);
  const [customFields] = useState(loadCustomFields);
  const isClosed = ['won', 'lost'].includes(deal.stage);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    const before = read(deal);
    const changes = {};
    for (const key of Object.keys(form)) {
      if (form[key] === before[key]) continue;
      if (key === 'value' || key === 'probability') changes[key] = Number(form[key]) || 0;
      else if (key === 'actual_close_date') changes[key] = form[key] ? new Date(`${form[key]}T12:00:00`).toISOString() : null;
      else if (key.endsWith('_date') || key === 'assigned_to') changes[key] = form[key] || null;
      else changes[key] = typeof form[key] === 'string' ? form[key].trim() : form[key];
    }
    if (JSON.stringify(custom) !== JSON.stringify(deal.metadata?.custom_fields || {})) {
      changes.metadata = { ...(deal.metadata || {}), custom_fields: custom };
    }
    if (!Object.keys(changes).length) return onDone();
    setSaving(true);
    try {
      await onUpdate(deal.id, changes);
      onDone();
    } catch {
      // The hook shows the error; the form keeps what was typed
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ชื่อดีล" className="sm:col-span-2" required value={form.title} onChange={set('title')} />
        <Field label="บริษัท" className="sm:col-span-2" value={form.company} onChange={set('company')} />
        <Field label="มูลค่า (บาท)" as={MoneyInput} value={form.value} onChange={set('value')} />
        <Field label="โอกาสปิด (%)" type="number" min="0" max="100" value={form.probability} onChange={set('probability')} />
        <Field label="วันปิดที่ตั้งไว้" type="date" value={form.expected_close_date} onChange={set('expected_close_date')} />
        {isClosed && <Field label="วันปิดจริง" type="date" value={form.actual_close_date} onChange={set('actual_close_date')} />}
        {teamMembers.length > 0 && (
          <Field as="select" label="ผู้ดูแล" value={form.assigned_to} onChange={set('assigned_to')}>
            <option value="">ไม่ระบุ</option>
            {teamMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </Field>
        )}
        <Field as="textarea" rows={3} label="รายละเอียด" className="sm:col-span-2" value={form.description} onChange={set('description')} />
        <label className="flex cursor-pointer items-center gap-2 text-sm text-ink sm:col-span-2">
          <input type="checkbox" checked={form.is_recurring} onChange={(e) => setForm((f) => ({ ...f, is_recurring: e.target.checked }))} className="accent-brand" /> สัญญาที่ต้องต่ออายุ
        </label>
        {form.is_recurring && <Field label="วันต่ออายุ" type="date" value={form.renewal_date} onChange={set('renewal_date')} />}
      </div>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-[15px] font-semibold text-ink">ผู้ติดต่อ</legend>
        <Field label="ชื่อ" className="sm:col-span-2" value={form.contact} onChange={set('contact')} />
        <Field label="โทรศัพท์" type="tel" value={form.contact_phone} onChange={set('contact_phone')} />
        <Field label="อีเมล" type="email" value={form.contact_email} onChange={set('contact_email')} />
      </fieldset>

      {customFields.length > 0 && (
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-[15px] font-semibold text-ink">ข้อมูลเพิ่มเติม</legend>
          {customFields.map((f) => <Field key={f.key} label={f.label} type={f.type || 'text'} value={custom[f.key] || ''} onChange={(e) => setCustom((c) => ({ ...c, [f.key]: e.target.value }))} />)}
        </fieldset>
      )}

      <div className="form-actions">
        <Button variant="ghost" onClick={onDone}>ยกเลิก</Button>
        <Button type="submit" disabled={saving}>{saving ? 'กำลังบันทึก' : 'บันทึก'}</Button>
      </div>
    </form>
  );
}
