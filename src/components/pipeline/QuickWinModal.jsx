import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useCustomers } from '../../hooks/useCustomers';
import { useAddDeal } from '../../hooks/useDeals';
import { useInFile } from '../../hooks/useInFile';
import { findCustomer } from '../../utils/findCustomer';
import { isPastMonth, toISODate } from '../../utils/workQueue';
import InFileField from '../sales/InFileField';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';
import Field from '../ui/Field';
import MoneyInput from '../ui/MoneyInput';

const empty = () => ({ title: '', company: '', value: '', date: toISODate(new Date()), description: '' });

/** Records a sale that is already closed, without taking it through the board. `initial` fills in known fields and `inFile`. */
export default function QuickWinModal({ open, onOpenChange, initial }) {
  const addDeal = useAddDeal();
  const { data: customers = [] } = useCustomers();
  const { guard } = useAccessGuard();
  const [form, setForm] = useState(() => ({ ...empty(), ...initial }));
  const { waiting, field } = useInFile(initial?.inFile ?? isPastMonth(form.date));
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const company = form.company.trim();
    guard(() => addDeal.mutate({
      title: form.title.trim(),
      company,
      customer_id: findCustomer(customers, company)?.id || null,
      value: Number(form.value) || 0,
      stage: 'won',
      probability: 100,
      actual_close_date: new Date(`${form.date}T12:00:00`).toISOString(),
      description: form.description.trim() || null,
      source: 'direct',
      sheet_pending: waiting,
    }, { onSuccess: () => { setForm(empty()); field.onChange(null); onOpenChange(false); } }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} confirmClose>
      <DialogContent className="p-5 md:p-6">
        <DialogTitle>บันทึกยอดที่ปิดแล้ว</DialogTitle>
        <DialogDescription className="mt-1">{field.shown ? 'สำหรับงานที่ไม่ได้ลงเป็นดีลไว้ก่อน' : 'นับเข้ายอดขายทันที ไม่ต้องสร้างดีลก่อน'}</DialogDescription>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <Field label="ขายอะไร" required autoFocus value={form.title} onChange={set('title')} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="ยอดขาย (บาท)" as={MoneyInput} required value={form.value} onChange={set('value')} />
            <Field label="วันที่ปิด" type="date" required value={form.date} onChange={set('date')} />
          </div>
          <Field label="ลูกค้า" list="quick-win-companies" value={form.company} onChange={set('company')} />
          <datalist id="quick-win-companies">{customers.map((c) => <option key={c.id} value={c.company || c.name} />)}</datalist>
          <InFileField {...field} />
          <Field as="textarea" rows={2} label="หมายเหตุ" value={form.description} onChange={set('description')} />
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>ยกเลิก</Button>
            <Button type="submit" disabled={addDeal.isPending}>{addDeal.isPending && <Loader2 size={15} className="animate-spin" />} บันทึกยอด</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
