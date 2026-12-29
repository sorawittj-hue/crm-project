import { useRef, useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { useSaveProduct } from '../../../hooks/useProducts';
import { KIND_LABEL } from '../../../utils/ictCheck';
import { guessKind, readProductPage, withVat } from '../../../utils/products';
import { DOCUMENT_TYPES } from '../../../utils/readDocument';
import { Button } from '../../ui/Button';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '../../ui/Dialog';
import Field from '../../ui/Field';
import MoneyInput from '../../ui/MoneyInput';
import { baht, titleOf } from './ictText';

const KINDS = [...Object.entries(KIND_LABEL), ['other', 'อื่น ๆ']];
const EMPTY = { name: '', code: '', brand: '', kind: '', price: '', url: '', spec: '' };
const amount = (text) => Number(String(text).replace(/,/g, '')) || null;

/** Adds a product to the library, or changes one that has an id. `onSaved(product)` gets the stored row. */
export default function ProductDialog({ initial = {}, onSaved, onClose }) {
  const [form, setForm] = useState(() => ({ ...EMPTY, ...Object.fromEntries(Object.entries(initial).map(([key, value]) => [key, value ?? ''])) }));
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const file = useRef(null);
  const save = useSaveProduct();
  const set = (key) => (e) => { setError(''); setForm((f) => ({ ...f, [key]: e.target.value })); };
  const guess = form.name || form.spec ? guessKind({ name: form.name, brand: form.brand, spec: form.spec }) : 'other';
  const price = amount(form.price);

  // A whole product page pasted into an empty form: sort it into its fields
  const paste = (e) => {
    const text = e.clipboardData.getData('text/plain');
    if (form.name || form.spec || text.trim().split('\n').length < 4) return;
    const page = readProductPage(text);
    if (!page.name) return;
    e.preventDefault();
    setForm((f) => ({ ...f, name: page.name.slice(0, 300), spec: page.spec, code: f.code || page.code, price: f.price || page.price || '' }));
  };

  const readFile = async (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    setReading(true);
    setError('');
    try {
      const { readDocument } = await import('../../../utils/readDocument');
      const text = (await readDocument(picked)).join('\n').slice(0, 20000);
      setForm((f) => ({ ...f, spec: text, name: f.name || titleOf(text) }));
    } catch (err) {
      setError(err.message);
    }
    setReading(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    const url = form.url.trim();
    if (!form.name.trim()) return setError('ใส่ชื่อรุ่น');
    if (url && !/^https?:\/\//i.test(url)) return setError('ลิงก์ต้องขึ้นต้นด้วย https://');
    try {
      const saved = await save.mutateAsync({ ...(initial.id && { id: initial.id }), name: form.name.trim(), code: form.code.trim(), brand: form.brand.trim(), kind: form.kind || guess, price, url, spec: form.spec.trim(), source: initial.source });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err.message);
    }
    return undefined;
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} confirmClose className="max-w-xl">
      <DialogContent className="p-5 md:p-6" aria-describedby={undefined}>
        <form onSubmit={submit} className="space-y-4">
          <DialogTitle>{initial.id ? 'แก้สินค้า' : 'เพิ่มสินค้าเข้าคลัง'}</DialogTitle>
          <Field label="ชื่อรุ่น" autoFocus maxLength={300} value={form.name} onChange={set('name')} placeholder="เช่น ThinkPad E14 Gen 6" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="รหัสสินค้า" maxLength={120} value={form.code} onChange={set('code')} placeholder="Part number" />
            <Field label="ยี่ห้อ" maxLength={80} value={form.brand} onChange={set('brand')} />
            <Field as="select" label="ประเภท" value={form.kind} onChange={set('kind')}>
              <option value="">{guess === 'other' ? 'ให้ระบบดูจากสเปก' : `${KIND_LABEL[guess]} (ระบบเดาให้)`}</option>
              {KINDS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </Field>
            <Field as={MoneyInput} label="ราคาขายก่อน VAT (บาท)" value={form.price} onChange={set('price')} hint={price ? `รวม VAT ${baht(withVat(price))} บาท` : undefined} />
          </div>
          <div>
            <Field as="textarea" rows={8} maxLength={20000} label="สเปก" value={form.spec} onChange={set('spec')} onPaste={paste} placeholder="วางสเปก หรือคัดลอกหน้าเว็บสินค้าทั้งหน้ามาวาง ระบบแยกชื่อ รหัส และราคาให้" />
            <Button variant="outline" size="sm" className="mt-2" disabled={reading} onClick={() => file.current.click()}>
              {reading ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />} {reading ? 'กำลังอ่าน' : 'อ่านจาก datasheet'}
            </Button>
            <input ref={file} type="file" accept={DOCUMENT_TYPES} className="hidden" onChange={readFile} aria-label="เลือก datasheet" tabIndex={-1} />
          </div>
          <Field label="ลิงก์" type="url" maxLength={1000} value={form.url} onChange={set('url')} placeholder="https://" />
          {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button type="submit" disabled={save.isPending || reading}>{save.isPending ? 'กำลังบันทึก' : 'บันทึก'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
