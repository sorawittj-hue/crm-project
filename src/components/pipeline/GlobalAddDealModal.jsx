import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useAddDeal } from '../../hooks/useDeals';
import { useCustomers } from '../../hooks/useCustomers';
import { useAppStore } from '../../store/useAppStore';
import { STAGES } from '../../lib/constants';
import { DEFAULT_STAGE_PROBABILITY } from '../../utils/salesIntelligence';
import { findCustomer } from '../../utils/findCustomer';
import { addDays, toISODate } from '../../utils/workQueue';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/Dialog';
import { Button } from '../ui/Button';
import Field from '../ui/Field';
import { Input } from '../ui/Input';
import MoneyInput from '../ui/MoneyInput';
import { Textarea } from '../ui/Textarea';

const emptyForm = () => ({
  company: '',
  title: '',
  expected_close_date: toISODate(addDays(new Date(), 30)),
  value: '',
  stage: 'lead',
  description: '',
});

/** Four fields and Enter. Stage and notes stay folded away. */
export default function GlobalAddDealModal() {
  const { isQuickAddOpen, closeQuickAdd } = useAppStore();
  const { data: customers = [] } = useCustomers();
  const addDeal = useAddDeal();
  const [form, setForm] = useState(emptyForm);
  const [showMore, setShowMore] = useState(false);
  const [error, setError] = useState('');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const close = () => {
    setForm(emptyForm());
    setShowMore(false);
    setError('');
    closeQuickAdd();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (addDeal.isPending) return;
    const company = form.company.trim();
    const title = form.title.trim() || company;
    const value = Number(form.value || 0);
    if (!title) return setError('ใส่ชื่อบริษัทหรือชื่อดีลอย่างน้อยหนึ่งช่อง');
    if (!Number.isFinite(value) || value < 0) return setError('มูลค่าต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป');

    const customer = findCustomer(customers, company);
    const today = toISODate(new Date());
    const closed = ['won', 'lost'].includes(form.stage);
    try {
      await addDeal.mutateAsync({
        title,
        company,
        customer_id: customer?.id || null,
        value,
        stage: form.stage,
        probability: DEFAULT_STAGE_PROBABILITY[form.stage],
        expected_close_date: form.expected_close_date || null,
        // A deal cannot have closed in the future
        actual_close_date: closed ? [form.expected_close_date || today, today].sort()[0] : null,
        description: form.description.trim() || null,
        source: 'direct',
      });
      close();
    } catch (err) {
      setError(err?.message || 'บันทึกไม่สำเร็จ ลองอีกครั้ง');
    }
    return undefined;
  };

  return (
    <Dialog open={isQuickAddOpen} onOpenChange={(v) => !v && close()} confirmClose>
      <DialogContent className="max-w-md p-5">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <DialogTitle>สร้างดีล</DialogTitle>
            <DialogDescription>ใส่แค่สี่ช่องนี้ก่อน รายละเอียดเติมทีหลังได้</DialogDescription>
          </div>

          <div>
            <Input label="ชื่อบริษัท" autoFocus list="quick-add-companies" value={form.company} onChange={set('company')} placeholder="เช่น บริษัท ABC จำกัด" />
            <datalist id="quick-add-companies">
              {customers.map((c) => <option key={c.id} value={c.company || c.name} />)}
            </datalist>
          </div>
          <Input label="ชื่อดีล" value={form.title} onChange={set('title')} placeholder="เช่น เซิร์ฟเวอร์ 2 เครื่อง" />
          <div className="grid grid-cols-2 gap-3">
            <Field as={MoneyInput} label="มูลค่า (บาท)" value={form.value} onChange={set('value')} placeholder="0" />
            <Input label="คาดว่าจะปิด" type="date" value={form.expected_close_date} onChange={set('expected_close_date')} />
          </div>

          <button type="button" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-ink">
            <ChevronDown size={15} className={showMore ? 'rotate-180' : ''} /> ขั้นตอนและหมายเหตุ
          </button>
          {showMore && (
            <div className="space-y-4">
              <label className="block text-[13px] font-medium text-ink-2">
                ขั้นตอน
                <select value={form.stage} onChange={set('stage')} className="field mt-1.5">
                  {STAGES.filter((s) => s.id !== 'lost').map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </label>
              <label className="block text-[13px] font-medium text-ink-2">
                หมายเหตุ
                <Textarea rows={2} value={form.description} onChange={set('description')} className="mt-1.5" />
              </label>
            </div>
          )}

          {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={close}>ยกเลิก</Button>
            <Button type="submit" disabled={addDeal.isPending}>{addDeal.isPending ? 'กำลังบันทึก' : 'สร้างดีล'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
