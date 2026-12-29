import { useDeferredValue, useId, useMemo, useRef, useState } from 'react';
import { FileText, Library, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { KIND_LABEL, checkItem, detectKind, kindsIn, rankItems } from '../../../utils/ictCheck';
import { normalize } from '../../../utils/ictFacts';
import { beforeVat } from '../../../utils/products';
import { Button } from '../../ui/Button';
import { useAccessGuard } from '../../../hooks/useAccessGuard';
import { useToast } from '../../ui/Toast';
import { NumberField, SelectField } from '../fields';
import { Comparison } from './IctCompare';
import ProductDialog from './ProductDialog';
import { STATUS, baht, priceOf, summary, titleOf } from './ictText';

const SAMPLE = `Notebook 14" สำหรับงานสำนักงาน
Intel Core Ultra 7 155U
16GB DDR5 5600 MT/s
1TB PCIe NVMe SSD
จอ 14" WUXGA (1920 x 1200) IPS
กล้อง 5 MP
USB-C 2 ช่อง, USB-A 2 ช่อง, HDMI 2.1, RJ-45 Gigabit LAN
Wi-Fi 6E + Bluetooth 5.3
Windows 11 Pro`;
const SHOWN = 3;

const ictBasis = (standard, item) => ({
  column: 'คุณลักษณะพื้นฐานตามเกณฑ์',
  lines: [`ราคากลาง: ${priceOf(item)} (รวมภาษีมูลค่าเพิ่ม)`],
  note: `อ้างอิงเกณฑ์ราคากลางและคุณลักษณะพื้นฐานการจัดหาอุปกรณ์และระบบคอมพิวเตอร์ ฉบับเดือน${standard.label} ข้อ ${item.no}`,
});

/** Paste a spec or choose a datasheet, and see which items of the standard it meets. */
export default function IctCheck({ standard, product, onChange, onClear }) {
  const { error } = useToast();
  const fileInput = useRef(null);
  const textId = useId();
  const [reading, setReading] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const { guard } = useAccessGuard();
  const text = useDeferredValue(product.text);
  const price = Number(String(product.price).replace(/,/g, '')) || null;
  const kinds = useMemo(() => kindsIn(standard), [standard]);
  const guess = useMemo(() => (text.trim() ? detectKind(text) : null), [text]);
  const kind = product.kind || (kinds.some(([id]) => id === guess) ? guess : '');

  const checked = useMemo(
    () => (text.trim() && kind ? rankItems(standard, text, { kind, cpuName: product.cpu || null, price }) : null),
    [standard, text, kind, product.cpu, price],
  );
  const results = checked?.results || [];
  const best = results.find((r) => r.item.no === product.item) || results[0];
  const editsOf = (item) => product.edits[`${standard.key}-${item.no}`] || {};
  const withEdits = (result) => checkItem(result.item, checked.facts, { price, edits: editsOf(result.item) });
  const shown = best && withEdits(best);
  const listed = results.filter((r, i) => showAll || i < SHOWN || r === best);

  const setEdits = (next) => onChange({ edits: { ...product.edits, [`${standard.key}-${best.item.no}`]: next } });
  // The first line names the product. What was filled in by hand belongs to that product only.
  const write = (next) => onChange(titleOf(next) === titleOf(product.text) ? { text: next } : { text: next, cpu: '', edits: {} });
  const chooseFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setReading(true);
    try {
      const { readDocument } = await import('../../../utils/readDocument');
      onChange({ text: (await readDocument(file)).join('\n'), cpu: '', kind: '', item: null, edits: {} });
    } catch (err) {
      error(err.message);
    }
    setReading(false);
  };

  return (
    <div className="space-y-7">
      <div className="grid gap-x-8 gap-y-5 xl:grid-cols-[minmax(0,1fr)_260px]">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <label htmlFor={textId} className="text-[13px] font-medium text-ink-2">สเปกสินค้าที่จะเสนอ</label>
            {product.text
              ? <button type="button" className="link text-[13px]" onClick={onClear}>ล้าง</button>
              : <button type="button" className="link text-[13px]" onClick={() => onChange({ text: SAMPLE })}>ลองตัวอย่าง</button>}
          </div>
          <textarea
            id={textId} rows={9} value={product.text} onChange={(e) => write(e.target.value)}
            placeholder="วางสเปกจากใบเสนอราคา เว็บผู้ผลิต หรือ TOR ไทยหรืออังกฤษก็ได้"
            className="field h-auto resize-y py-2.5 leading-relaxed"
          />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button variant="outline" size="sm" disabled={reading} onClick={() => fileInput.current.click()}>
              {reading ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />} {reading ? 'กำลังอ่าน' : 'เลือกไฟล์'}
            </Button>
            <input ref={fileInput} type="file" accept=".pdf,.docx,.xlsx,.txt" className="hidden" onChange={chooseFile} aria-label="เลือกไฟล์สเปก" tabIndex={-1} />
            <p className="text-[13px] text-ink-3">PDF, Word, Excel · อ่านในเครื่องของคุณ ไม่ส่งไฟล์ออกไปไหน</p>
          </div>
        </div>
        <div className="grid content-start gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <SelectField
            label="ประเภทสินค้า" value={product.kind} onChange={(value) => { onChange({ kind: value, item: null }); setShowAll(false); }}
            options={[['', guess && kind && !product.kind ? `${KIND_LABEL[guess]} (ระบบเดาให้)` : 'ให้ระบบดูจากสเปก'], ...kinds]}
          />
          <NumberField label="ราคาที่จะเสนอ รวม VAT" unit="บาท" money value={product.price} onChange={(value) => onChange({ price: value })} />
          {checked?.facts.cpus.length > 1 && (
            <SelectField label="CPU ของรุ่นที่เสนอ" value={checked.facts.cpu.name} onChange={(value) => onChange({ cpu: value })} options={checked.facts.cpus.map((c) => [c.name, c.name])} />
          )}
        </div>
      </div>

      {normalize(text).trim() && !kind && <p role="status" className="text-sm text-ink-2">ยังดูไม่ออกว่าเป็นสินค้าประเภทไหน เลือกประเภทสินค้าก่อน</p>}

      {best && (
        <>
          <section aria-label="รายการในเกณฑ์" aria-live="polite">
            <h3 className="mb-2 text-[13px] font-medium text-ink-2">เทียบกับเกณฑ์ {KIND_LABEL[kind]} {results.length} รายการ เรียงจากที่ตรงที่สุด</h3>
            <ul className="space-y-1">
              {listed.map((result) => {
                const active = result === best;
                const now = withEdits(result);
                const { icon: Icon, className } = STATUS[now.fail || now.overPrice ? 'fail' : now.status];
                return (
                  <li key={result.item.no}>
                    <button type="button" aria-pressed={active} onClick={() => onChange({ item: result.item.no })} className={cn('flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors', active ? 'bg-brand-soft' : 'hover:bg-sunken')}>
                      <Icon size={18} strokeWidth={2.4} className={cn('mt-0.5 shrink-0', className)} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-ink">ข้อ {result.item.no} {result.item.name}</span>
                        <span className="mt-0.5 block text-[13px] text-ink-2">{summary(now, price)}</span>
                      </span>
                      <span className="shrink-0 text-sm tabular-nums text-ink-2">{result.item.price ? baht(result.item.price) : '-'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {results.length > SHOWN && (
              <Button variant="ghost" size="sm" className="mt-1" onClick={() => setShowAll(!showAll)}>{showAll ? 'ย่อรายการ' : `ดูอีก ${results.length - SHOWN} รายการ`}</Button>
            )}
          </section>
          <Comparison
            result={shown} price={price} title={titleOf(product.text)}
            heading={`ข้อ ${best.item.no} ${best.item.name}`}
            detail={`ราคากลาง ${priceOf(best.item)} รวม VAT${price ? ` · เสนอ ${baht(price)} บาท` : ''}`}
            basis={ictBasis(standard, best.item)}
            fileName={`ตารางเปรียบเทียบ ข้อ ${best.item.no}`}
            onEdit={(i, change) => setEdits({ ...editsOf(best.item), [i]: change })}
            onReset={(i) => setEdits(Object.fromEntries(Object.entries(editsOf(best.item)).filter(([key]) => Number(key) !== i)))}
          />
          <Button variant="outline" onClick={() => guard(() => setSaving(true))}><Library size={16} /> บันทึกสินค้านี้เข้าคลัง</Button>
          <p className="text-xs leading-relaxed text-ink-3">ระบบอ่านจากข้อความที่ให้มา และใช้ข้อมูลผู้ผลิตเมื่อบอกแค่รุ่น CPU ตรวจกับเอกสารผู้ผลิตอีกครั้งก่อนยื่นเสนอราคา</p>
        </>
      )}
      {saving && <ProductDialog initial={{ name: titleOf(product.text), spec: product.text.trim().split('\n').slice(1).join('\n'), kind, price: beforeVat(price) || '' }} onClose={() => setSaving(false)} />}
    </div>
  );
}
