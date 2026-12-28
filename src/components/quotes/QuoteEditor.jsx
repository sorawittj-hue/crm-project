import { useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { formatFullCurrency } from '../../lib/formatters';
import { emptyItem, formatAmount, lineTotal, quoteProblem, quoteTotals, VAT_MODES } from '../../utils/quote';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogTitle } from '../ui/Dialog';
import Field from '../ui/Field';
import MoneyInput from '../ui/MoneyInput';

const EARLY = ['lead', 'contact'];

/** Writes or changes one quotation. `onSave(quote, dealChanges)` may throw; the form then stays open. */
export default function QuoteEditor({ quote, deal, others, onSave, onClose }) {
  const [form, setForm] = useState(quote);
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);
  const [setValue, setSetValue] = useState(!Number(deal.value));
  const [advance, setAdvance] = useState(!quote.id);
  const totals = quoteTotals(form);
  const canAdvance = EARLY.includes(deal.stage);
  const valueDiffers = Math.round(totals.net) !== Math.round(Number(deal.value) || 0);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setCustomer = (key) => (e) => setForm((f) => ({ ...f, customer: { ...f.customer, [key]: e.target.value } }));
  const setItem = (i, key) => (e) => setForm((f) => ({ ...f, items: f.items.map((item, n) => (n === i ? { ...item, [key]: e.target.value } : item)) }));

  const submit = async (e) => {
    e.preventDefault();
    const wrong = quoteProblem(form, others);
    setProblem(wrong);
    if (wrong) return;
    setSaving(true);
    try {
      await onSave(form, {
        ...(setValue && valueDiffers && { value: Math.round(totals.net) }),
        ...(advance && canAdvance && { stage: 'proposal' }),
      });
    } catch {
      setSaving(false); // The hook shows the reason; what was typed stays
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} className="max-w-3xl" confirmClose>
      <DialogContent className="p-5 md:p-6">
        <DialogTitle>{quote.id ? `แก้ไข ${quote.number}` : 'ใบเสนอราคาใหม่'}</DialogTitle>
        <form onSubmit={submit} className="mt-5 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="เลขที่" value={form.number} onChange={set('number')} />
            <Field label="วันที่" type="date" required value={form.date} onChange={set('date')} />
            <Field label="ยืนราคาถึง" type="date" value={form.valid_until} onChange={set('valid_until')} />
          </div>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-[15px] font-semibold text-ink">ลูกค้า</legend>
            <Field label="ชื่อบริษัท" value={form.customer.company} onChange={setCustomer('company')} />
            <Field label="ผู้ติดต่อ" value={form.customer.contact} onChange={setCustomer('contact')} />
            <Field as="textarea" rows={2} label="ที่อยู่" className="sm:col-span-2" value={form.customer.address} onChange={setCustomer('address')} />
            <Field label="เลขผู้เสียภาษี" inputMode="numeric" value={form.customer.tax_id} onChange={setCustomer('tax_id')} />
            <div className="grid grid-cols-2 gap-4">
              <Field label="โทรศัพท์" type="tel" value={form.customer.phone} onChange={setCustomer('phone')} />
              <Field label="อีเมล" type="email" value={form.customer.email} onChange={setCustomer('email')} />
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-[15px] font-semibold text-ink">รายการ</legend>
            <ul className="space-y-3">
              {form.items.map((item, i) => (
                <li key={i} className="rounded-xl border border-line p-3">
                  <div className="flex items-start gap-2">
                    <Field as="textarea" rows={2} label={`รายการที่ ${i + 1}`} className="flex-1" value={item.description} onChange={setItem(i, 'description')} />
                    {form.items.length > 1 && <button type="button" className="icon-btn mt-6 hover:text-bad" aria-label={`ลบรายการที่ ${i + 1}`} onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, n) => n !== i) }))}><Trash2 size={16} /></button>}
                  </div>
                  <div className="mt-3 grid grid-cols-2 items-end gap-3 sm:grid-cols-[90px_110px_1fr_1fr]">
                    <Field label="จำนวน" type="number" min="0" step="any" value={item.qty} onChange={setItem(i, 'qty')} />
                    <Field label="หน่วย" placeholder="เครื่อง" value={item.unit} onChange={setItem(i, 'unit')} />
                    <Field label="ราคาต่อหน่วย" as={MoneyInput} value={item.price} onChange={setItem(i, 'price')} />
                    <p className="pb-2 text-right text-sm font-medium tabular-nums text-ink">{formatAmount(lineTotal(item))}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setForm((f) => ({ ...f, items: [...f.items, emptyItem()] }))}><Plus size={15} /> เพิ่มรายการ</Button>
          </fieldset>

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-4">
              <Field label="ส่วนลด (บาท)" as={MoneyInput} value={form.discount} onChange={set('discount')} />
              <Field as="select" label="ภาษีมูลค่าเพิ่ม" value={form.vat} onChange={set('vat')}>
                {Object.entries(VAT_MODES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </Field>
            </div>
            <dl className="self-end rounded-xl bg-sunken p-4 text-sm">
              {[['รวมเป็นเงิน', totals.subtotal], totals.discount > 0 && ['ส่วนลด', -totals.discount], form.vat === 'included' && ['ราคาก่อน VAT', totals.net], form.vat !== 'none' && ['VAT 7%', totals.vat]].filter(Boolean).map(([label, value]) => (
                <div key={label} className="flex justify-between py-0.5 text-ink-2"><dt>{label}</dt><dd className="tabular-nums">{formatAmount(value)}</dd></div>
              ))}
              <div className="mt-2 flex justify-between border-t border-line pt-2 text-[15px] font-semibold text-ink"><dt>ยอดรวมทั้งสิ้น</dt><dd className="tabular-nums">{formatAmount(totals.total)}</dd></div>
            </dl>
          </div>

          <Field as="textarea" rows={3} label="เงื่อนไข" placeholder="เช่น ชำระภายใน 30 วันหลังส่งของ" value={form.terms} onChange={set('terms')} />

          {(valueDiffers || canAdvance) && (
            <div className="space-y-2 border-t border-line pt-4 text-sm text-ink">
              {valueDiffers && <label className="flex items-center gap-2.5"><input type="checkbox" className="accent-brand" checked={setValue} onChange={(e) => setSetValue(e.target.checked)} /> ตั้งมูลค่าดีลเป็น {formatFullCurrency(totals.net)} (ก่อน VAT)</label>}
              {canAdvance && <label className="flex items-center gap-2.5"><input type="checkbox" className="accent-brand" checked={advance} onChange={(e) => setAdvance(e.target.checked)} /> ย้ายดีลไปขั้นเสนอราคา</label>}
            </div>
          )}

          {problem && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-[13px] text-bad">{problem}</p>}
          <div className="form-actions">
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button type="submit" disabled={saving}>{saving && <Loader2 size={15} className="animate-spin" />} บันทึก</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
