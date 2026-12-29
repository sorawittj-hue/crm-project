import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { FileText, Loader2, Plus, Printer } from 'lucide-react';
import { useAccessGuard } from '../../../hooks/useAccessGuard';
import { useProducts } from '../../../hooks/useProducts';
import { checkProduct, readAhead, withVat } from '../../../utils/products';
import { printElement } from '../../../utils/printElement';
import { DOCUMENT_TYPES } from '../../../utils/readDocument';
import { matchStandard, parseTor, requirementsOf } from '../../../utils/tor';
import { Button } from '../../ui/Button';
import ConfirmDialog from '../../ui/ConfirmDialog';
import { useToast } from '../../ui/Toast';
import { CompareSheet } from './IctCompare';
import TorDealDialog from './TorDealDialog';
import TorItem from './TorItem';
import TorItemDialog from './TorItemDialog';
import { baht } from './ictText';
import { newItemId } from './useTorWork';

const SAMPLE = `โครงการจัดซื้อครุภัณฑ์คอมพิวเตอร์ ประจำปีงบประมาณ ๒๕๗๐
๑. เครื่องคอมพิวเตอร์โน้ตบุ๊ก สำหรับงานประมวลผล จำนวน ๑๐ เครื่อง ราคาเครื่องละ ๒๘,๐๐๐ บาท
๑.๑ มีหน่วยประมวลผลกลาง (CPU) ที่มีแกนหลักรวมกันไม่น้อยกว่า ๘ แกนหลัก (๘ core) และแกนเสมือนรวมกันไม่น้อยกว่า ๘ แกนเสมือน (๘ Thread)
๑.๒ มีหน่วยความจำหลัก (RAM) ชนิด DDR5 หรือดีกว่า มีขนาดไม่น้อยกว่า ๑๖ GB
๑.๓ มีหน่วยจัดเก็บข้อมูลชนิด Solid State Drive ขนาดความจุไม่น้อยกว่า ๑ TB จำนวน ๑ หน่วย
๑.๔ มีจอภาพขนาดไม่น้อยกว่า ๑๔ นิ้ว ความละเอียดไม่น้อยกว่า ๑,๙๒๐ x ๑,๐๘๐ Pixel
๑.๕ มีน้ำหนักไม่เกิน ๑.๖ กิโลกรัม
๑.๖ รับประกันไม่น้อยกว่า ๓ ปี แบบ On-site Service
๒. เครื่องคอมพิวเตอร์ สำหรับงานสำนักงาน จำนวน ๕ เครื่อง
๓. เครื่องสำรองไฟฟ้า ขนาด ๘๐๐ VA จำนวน ๑๕ เครื่อง
กำหนดส่งมอบภายใน ๓๐ วัน นับถัดจากวันลงนามในสัญญา
วงเงินงบประมาณ ๔๕๗,๕๐๐ บาท`;

const amount = (text) => Number(String(text ?? '').replace(/,/g, '')) || null;

/** Paste the TOR or choose its file. */
function Input({ text, onText, onRead }) {
  const { error } = useToast();
  const id = useId();
  const file = useRef(null);
  const [reading, setReading] = useState(false);

  const analyse = (input) => {
    const tor = parseTor(input);
    if (!tor.items.length) return error('ไม่พบรายการสินค้าในข้อความนี้ ใส่ชื่อสินค้าพร้อมจำนวน เช่น โน้ตบุ๊ก 5 เครื่อง');
    return onRead(tor, Array.isArray(input) ? input.join('\n') : input);
  };
  const choose = async (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    setReading(true);
    try {
      const { readDocument } = await import('../../../utils/readDocument');
      const lines = await readDocument(picked);
      onText(lines.join('\n'));
      analyse(lines);
    } catch (err) {
      error(err.message);
    }
    setReading(false);
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-medium text-ink-2">TOR หรือสเปกที่ลูกค้าส่งมา</label>
        {text ? <button type="button" className="link text-[13px]" onClick={() => onText('')}>ล้าง</button> : <button type="button" className="link text-[13px]" onClick={() => onText(SAMPLE)}>ลองตัวอย่าง</button>}
      </div>
      <textarea id={id} rows={12} value={text} onChange={(e) => onText(e.target.value)} placeholder="วางข้อความ TOR อีเมล หรือแชตจากลูกค้า ระบบจะแยกเป็นรายการ บอกสเปกที่ต้องได้ และเลือกรุ่นที่ผ่านจากคลังให้" className="field h-auto resize-y py-2.5 leading-relaxed" />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button disabled={!text.trim() || reading} onClick={() => analyse(text)}>แกะรายการ</Button>
        <Button variant="outline" disabled={reading} onClick={() => file.current.click()}>
          {reading ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} {reading ? 'กำลังอ่าน' : 'เลือกไฟล์ TOR'}
        </Button>
        <input ref={file} type="file" accept={DOCUMENT_TYPES} className="hidden" onChange={choose} aria-label="เลือกไฟล์ TOR" tabIndex={-1} />
        <p className="text-[13px] text-ink-3">PDF, Word, Excel · อ่านในเครื่องของคุณ ไม่ส่งไฟล์ออกไปไหน</p>
      </div>
    </div>
  );
}

/** Works through a customer's TOR: item by item, what passes, what to offer, then a deal with its quotation. */
export default function TorView({ standard, work }) {
  const { work: { text, tor }, setWork, setTor, setItem, clear } = work;
  const { data: products = [], isError } = useProducts();
  const { guard } = useAccessGuard();
  const [open, setOpen] = useState(() => tor?.items.find((i) => !i.pick)?.id || null);
  const [editing, setEditing] = useState(null); // an item, or {} for a new one
  const [dealOpen, setDealOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const sheets = useRef(null);
  const items = useDeferredValue(tor?.items);

  // Reading a product takes a moment, so it happens while the person is still pasting
  useEffect(() => readAhead(products), [products]);

  const entries = useMemo(() => (items || []).map((item) => {
    const standardItem = item.std === undefined ? matchStandard(item, standard) : standard.items.find((s) => s.no === item.std) || null;
    return { item, standardItem, requirement: requirementsOf(item, standardItem, standard) };
  }), [items, standard]);
  const rows = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    return entries.map((entry) => {
      const { item, requirement } = entry;
      const product = item.pick && byId.get(item.pick.productId);
      if (!product) return { ...entry, chosen: null };
      const price = amount(item.pick.price);
      return { ...entry, chosen: { product, price, result: checkProduct(requirement, product, { price, edits: item.pick.edits }) } };
    });
  }, [entries, products]);

  if (!tor) {
    const start = (found, read) => {
      const list = found.items.map((item) => ({ ...item, id: newItemId() }));
      setWork({ text: read, tor: { ...found, items: list } });
      setOpen(list[0].id);
    };
    return <Input text={text} onText={(next) => setWork({ text: next, tor: null })} onRead={start} />;
  }

  const chosen = rows.filter((r) => r.chosen);
  const total = chosen.reduce((sum, r) => sum + (withVat(r.chosen.price) || 0) * r.item.qty, 0);
  const ceiling = tor.budget || (rows.every((r) => r.requirement.price) ? rows.reduce((sum, r) => sum + r.requirement.price * r.item.qty, 0) : null);
  const failing = chosen.filter((r) => r.chosen.result.fail).length;
  const dear = chosen.filter((r) => r.chosen.result.overPrice).length;
  const basisOf = ({ requirement, standardItem }) => ({
    column: requirement.borrowed ? 'คุณลักษณะพื้นฐานตามเกณฑ์' : 'คุณลักษณะตามข้อกำหนด (TOR)',
    project: tor.title,
    note: requirement.borrowed ? `อ้างอิงเกณฑ์ราคากลางและคุณลักษณะพื้นฐานการจัดหาอุปกรณ์และระบบคอมพิวเตอร์ ฉบับเดือน${standard.label} ข้อ ${standardItem.no}` : 'เปรียบเทียบตามข้อกำหนดของผู้ซื้อ',
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1 basis-80">
          <h3 className="font-semibold leading-snug text-ink">{tor.title || 'TOR ของลูกค้า'}</h3>
          <p className="mt-1 text-sm text-ink-2">
            {rows.length} รายการ · เลือกรุ่นแล้ว {chosen.length}
            {total > 0 && <> · รวม <span className="font-medium tabular-nums text-ink">{baht(Math.round(total))}</span> บาท รวม VAT</>}
            {ceiling && <span className={total > ceiling ? 'text-bad' : undefined}>{total > 0 ? ' จากงบ ' : ' · งบ '}{baht(Math.round(ceiling))}{total > ceiling && ` เกิน ${baht(Math.ceil(total - ceiling))}`}</span>}
          </p>
          {(failing > 0 || dear > 0) && <p className="mt-1 text-[13px] text-bad">{[failing && `${failing} รายการที่เลือกมีข้อที่ไม่ผ่าน`, dear && `${dear} รายการราคาเกิน`].filter(Boolean).join(' · ')}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {chosen.length > 0 && <Button variant="outline" onClick={() => printElement(sheets.current, 'ตารางเปรียบเทียบคุณลักษณะ')}><Printer size={16} /> พิมพ์ตารางเทียบ</Button>}
          <Button disabled={!chosen.length} onClick={() => guard(() => setDealOpen(true))}>สร้างดีลและใบเสนอราคา</Button>
        </div>
      </div>
      {isError && <p role="status" className="text-[13px] text-warn">โหลดคลังสินค้าไม่ได้ ตอนนี้ดูได้แค่สเปกที่ต้องได้</p>}

      <ul className="divide-y divide-line border-y border-line">
        {rows.map((entry, index) => (
          <TorItem
            key={entry.item.id} entry={entry} index={index} products={products} standard={standard} basis={basisOf(entry)}
            open={open === entry.item.id} onToggle={() => setOpen(open === entry.item.id ? null : entry.item.id)}
            onChange={(changes) => setItem(entry.item.id, changes)} onEdit={() => setEditing(entry.item)}
          />
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditing({})}><Plus size={14} /> เพิ่มรายการ</Button>
        <Button variant="ghost" size="sm" onClick={() => setWork({ text, tor: null })}>แก้ข้อความ TOR</Button>
        <Button variant="ghost" size="sm" onClick={() => setClearing(true)}>เริ่ม TOR ใหม่</Button>
      </div>

      {tor.conditions.length > 0 && (
        <section className="section" aria-label="เงื่อนไขอื่นใน TOR">
          <h4 className="text-[13px] font-medium text-ink-2">เงื่อนไขอื่นใน TOR ที่ต้องดู</h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink">{tor.conditions.map((c) => <li key={c}>{c}</li>)}</ul>
        </section>
      )}
      <p className="text-xs leading-relaxed text-ink-3">ระบบอ่านจากข้อความที่ให้มา ตรวจกับ TOR และเอกสารผู้ผลิตอีกครั้งก่อนยื่นเสนอราคา</p>

      <div hidden>
        <div ref={sheets}>
          {chosen.map((r) => <CompareSheet key={r.item.id} result={r.chosen.result} title={r.chosen.product.name} price={withVat(r.chosen.price)} basis={basisOf(r)} />)}
        </div>
      </div>

      {editing && (
        <TorItemDialog
          item={editing} onClose={() => setEditing(null)}
          onSave={(changes) => {
            // The lines may have moved, so results corrected by hand no longer fit
            if (editing.id) return setItem(editing.id, { ...changes, pick: editing.pick && (changes.specs.join() === editing.specs.join() ? editing.pick : { ...editing.pick, edits: {} }) });
            const id = newItemId();
            setTor({ items: [...tor.items, { ...changes, id }] });
            return setOpen(id);
          }}
          onRemove={editing.id && tor.items.length > 1 ? () => setTor({ items: tor.items.filter((i) => i.id !== editing.id) }) : undefined}
        />
      )}
      {dealOpen && <TorDealDialog title={tor.title} lines={chosen.map((r) => ({ item: r.item, product: r.chosen.product, price: r.chosen.price }))} skipped={rows.length - chosen.length} onClose={() => setDealOpen(false)} />}
      <ConfirmDialog open={clearing} onOpenChange={setClearing} title="เริ่ม TOR ใหม่?" description="รายการและรุ่นที่เลือกไว้จะหายไป คลังสินค้าอยู่เหมือนเดิม" confirmLabel="เริ่มใหม่" onConfirm={clear} />
    </div>
  );
}
