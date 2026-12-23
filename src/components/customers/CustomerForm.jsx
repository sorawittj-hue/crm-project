import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '../ui/Button';
import Field from '../ui/Field';

const FIELDS = ['name', 'company', 'email', 'phone', 'industry', 'tier', 'tax_id', 'address', 'notes'];

/** Add or edit a customer. `onSave` receives the fields and may throw; the message is shown in the form. */
export default function CustomerForm({ customer, saveLabel = 'บันทึก', onSave, onCancel, extra }) {
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, customer?.[k] || (k === 'tier' ? 'Silver' : '')])));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) });

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const name = form.name.trim() || form.company.trim();
    if (!name) { setError('ใส่ชื่อลูกค้าหรือชื่อบริษัทอย่างน้อยหนึ่งอย่าง'); return; }
    setSaving(true);
    setError('');
    try {
      await onSave({ ...form, name });
    } catch (err) {
      setError(err?.message || 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="บริษัท" autoFocus={!customer} {...bind('company')} />
      <Field label="ชื่อผู้ติดต่อหลัก" {...bind('name')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="เบอร์โทร" type="tel" {...bind('phone')} />
        <Field label="อีเมล" type="email" {...bind('email')} />
        <Field label="อุตสาหกรรม" {...bind('industry')} />
        <Field as="select" label="ระดับลูกค้า" {...bind('tier')}>
          {['Silver', 'Gold', 'Platinum'].map((tier) => <option key={tier}>{tier}</option>)}
        </Field>
      </div>
      <Field label="เลขผู้เสียภาษี" inputMode="numeric" {...bind('tax_id')} />
      <Field as="textarea" label="ที่อยู่" rows={2} {...bind('address')} />
      <Field as="textarea" label="บันทึก" rows={3} {...bind('notes')} />
      {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
      <div className="flex items-center gap-2 pt-1">
        {extra}
        <span className="flex-1" />
        {onCancel && <Button variant="outline" onClick={onCancel} disabled={saving}>ยกเลิก</Button>}
        <Button type="submit" disabled={saving}>{saving && <Loader2 size={15} className="animate-spin" />} {saveLabel}</Button>
      </div>
    </form>
  );
}
