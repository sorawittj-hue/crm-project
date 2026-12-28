import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { STAGES } from '../../lib/constants';
import { findCustomer } from '../../utils/findCustomer';
import { DEFAULT_STAGE_PROBABILITY } from '../../utils/salesIntelligence';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogTitle } from '../ui/Dialog';
import Field from '../ui/Field';
import MoneyInput from '../ui/MoneyInput';

function start(customer) {
  return {
    title: '',
    company: customer?.company || customer?.name || '',
    value: '',
    stage: 'lead',
    probability: String(DEFAULT_STAGE_PROBABILITY.lead),
    expected_close_date: '',
    assigned_to: '',
    is_recurring: false,
    renewal_date: '',
    contact: customer?.name || '',
    contact_phone: customer?.phone || '',
    contact_email: customer?.email || '',
    description: '',
  };
}

function AddDealForm({ customer, customers, teamMembers, onSave, onClose }) {
  const [form, setForm] = useState(() => start(customer));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const linked = findCustomer(customers, form.company);

  const setCompany = (e) => {
    const company = e.target.value;
    const match = findCustomer(customers, company);
    // Fill the contact from the customer record, without overwriting what was typed
    setForm((f) => ({
      ...f,
      company,
      contact: f.contact || match?.name || '',
      contact_phone: f.contact_phone || match?.phone || '',
      contact_email: f.contact_email || match?.email || '',
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const closed = ['won', 'lost'].includes(form.stage);
    try {
      await onSave({
        ...form,
        title: form.title.trim(),
        company: form.company.trim(),
        customer_id: linked?.id || null,
        value: Number(form.value) || 0,
        probability: Number(form.probability) || 0,
        expected_close_date: form.expected_close_date || null,
        actual_close_date: closed ? new Date(form.expected_close_date ? `${form.expected_close_date}T12:00:00` : Date.now()).toISOString() : null,
        renewal_date: (form.is_recurring && form.renewal_date) || null,
        assigned_to: form.assigned_to || null,
        description: form.description.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-5 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Field label="บริษัท" required autoFocus list="add-deal-companies" value={form.company} onChange={setCompany} hint={form.company.trim() ? (linked ? 'เชื่อมกับลูกค้าในระบบแล้ว' : 'ยังไม่มีในรายชื่อลูกค้า') : undefined} />
          <datalist id="add-deal-companies">{customers.map((c) => <option key={c.id} value={c.company || c.name} />)}</datalist>
        </div>
        <Field label="ชื่อดีล" required value={form.title} onChange={set('title')} />
        <Field label="มูลค่า (บาท)" as={MoneyInput} required value={form.value} onChange={set('value')} />
        <Field label={['won', 'lost'].includes(form.stage) ? 'วันที่ปิด' : 'คาดว่าจะปิด'} type="date" value={form.expected_close_date} onChange={set('expected_close_date')} />
        <Field as="select" label="ขั้นตอน" value={form.stage} onChange={(e) => setForm((f) => ({ ...f, stage: e.target.value, probability: String(DEFAULT_STAGE_PROBABILITY[e.target.value]) }))}>
          {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </Field>
        <Field label="โอกาสปิด (%)" type="number" min="0" max="100" value={form.probability} onChange={set('probability')} />
        {teamMembers.length > 0 && (
          <Field as="select" label="ผู้ดูแล" value={form.assigned_to} onChange={set('assigned_to')}>
            <option value="">ไม่ระบุ</option>
            {teamMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </Field>
        )}
        <label className="flex cursor-pointer items-center gap-2 self-end pb-2.5 text-sm text-ink">
          <input type="checkbox" checked={form.is_recurring} onChange={(e) => setForm((f) => ({ ...f, is_recurring: e.target.checked }))} className="accent-brand" /> สัญญาที่ต้องต่ออายุ
        </label>
        {form.is_recurring && <Field label="วันต่ออายุ" type="date" value={form.renewal_date} onChange={set('renewal_date')} />}
      </div>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 text-[15px] font-semibold text-ink">ผู้ติดต่อ</legend>
        <Field label="ชื่อ" value={form.contact} onChange={set('contact')} />
        <Field label="โทรศัพท์" type="tel" value={form.contact_phone} onChange={set('contact_phone')} />
        <Field label="อีเมล" type="email" value={form.contact_email} onChange={set('contact_email')} />
      </fieldset>
      <Field as="textarea" rows={2} label="หมายเหตุ" value={form.description} onChange={set('description')} />
      {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
      <div className="form-actions">
        <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
        <Button type="submit" disabled={saving}>{saving && <Loader2 size={15} className="animate-spin" />} สร้างดีล</Button>
      </div>
    </form>
  );
}

/** Every field at once. The four-field version is GlobalAddDealModal. */
export default function AddDealDialog({ open, onClose, ...form }) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()} className="max-w-2xl" confirmClose>
      <DialogContent className="p-5 md:p-6">
        <DialogTitle>สร้างดีลแบบละเอียด</DialogTitle>
        {open && <AddDealForm onClose={onClose} {...form} />}
      </DialogContent>
    </Dialog>
  );
}
