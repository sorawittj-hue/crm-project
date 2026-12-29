import { useMemo, useState } from 'react';
import { ChevronDown, Copy, ExternalLink, Pencil, Plus } from 'lucide-react';
import { useAccessGuard } from '../../../hooks/useAccessGuard';
import { cn } from '../../../lib/utils';
import { KIND_LABEL, kindOfItem } from '../../../utils/ictCheck';
import { beforeVat, rankProducts, withVat } from '../../../utils/products';
import { Button } from '../../ui/Button';
import Tag from '../../ui/Tag';
import { useToast } from '../../ui/Toast';
import { NumberField } from '../fields';
import { Comparison } from './IctCompare';
import PassingCpus from './PassingCpus';
import ProductDialog from './ProductDialog';
import { STATUS, baht, summary } from './ictText';

const SHOWN = 5;

/** What the customer asks for, short enough to shop by. Lines that go beyond the standard are marked. */
function Needs({ item, requirement, standardItem }) {
  const { success, error } = useToast();
  const [full, setFull] = useState(false);
  const { needs, borrowed } = requirement;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText([`ขอราคา ${item.name} จำนวน ${item.qty} ${item.unit}`, 'สเปกขั้นต่ำ', ...needs.map((n) => `- ${n.spec}`)].join('\n'));
      success('คัดลอกแล้ว ส่งให้ผู้จำหน่ายได้เลย');
    } catch {
      error('คัดลอกไม่ได้ เบราว์เซอร์ไม่อนุญาต');
    }
  };
  if (!needs.length) return <p className="text-sm text-ink-2">TOR ไม่ได้ให้ข้อกำหนดของรายการนี้ กดแก้รายการเพื่อใส่เอง หรือเลือกข้อในเกณฑ์ ICT ด้านล่าง</p>;
  return (
    <section aria-label="สเปกที่ต้องได้">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h4 className="text-[13px] font-medium text-ink-2">สเปกที่ต้องได้{borrowed && ' ตามเกณฑ์ ICT เพราะ TOR ไม่ได้ระบุ'}</h4>
        <div className="flex items-center gap-4">
          <button type="button" className="link text-[13px]" aria-expanded={full} onClick={() => setFull(!full)}>{full ? 'ดูแบบย่อ' : 'ดูข้อความเต็ม'}</button>
          <button type="button" className="link inline-flex items-center gap-1.5 text-[13px]" onClick={copy}><Copy size={13} /> คัดลอกไปขอราคา</button>
        </div>
      </div>
      <ul className={cn('mt-2 border-t border-line', !full && 'gap-x-10 md:grid md:grid-cols-2')}>
        {needs.map(({ topic, short, spec, against }, i) => (
          <li key={i} className="flex gap-3 border-b border-line py-2 text-sm">
            {full ? <span className="whitespace-pre-line leading-relaxed text-ink">{spec}</span> : (
              <>
                {topic && <span className="w-24 shrink-0 text-ink-3">{topic}</span>}
                <span className={cn('min-w-0 flex-1 text-ink', !short && 'line-clamp-2')} title={spec}>{short || spec}</span>
              </>
            )}
            {against && against.status !== 'same' && <span className="ml-auto shrink-0" title={against.line ? `เกณฑ์ ICT: ${against.line}` : `ไม่มีในเกณฑ์ ICT ข้อ ${standardItem.no}`}><Tag tone="brand">{against.status === 'changed' ? 'ต่างจากเกณฑ์' : 'เพิ่มจากเกณฑ์'}</Tag></span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** How the library does on this item, without calling a product with open questions a pass. */
function tally(ranked, offerable, kind) {
  if (!ranked.length) return `ยังไม่มี${KIND_LABEL[kind] || 'สินค้าประเภทนี้'}ในคลัง`;
  const sure = offerable.filter((r) => r.status === 'pass').length;
  const ask = offerable.length - sure;
  const dear = ranked.filter((r) => !r.fail && r.overPrice).length;
  const parts = [sure && `ผ่านครบ ${sure} รุ่น`, ask && `ต้องเช็กเพิ่ม ${ask} รุ่น`, !offerable.length && dear && `ผ่านสเปกแต่ราคาเกิน ${dear} รุ่น`].filter(Boolean);
  return `${parts.join(' · ') || 'ยังไม่มีรุ่นที่ผ่าน'} จาก ${ranked.length} รุ่นในคลัง`;
}

function Candidate({ result, limit, active, onChoose }) {
  const { product } = result;
  const price = withVat(product.price);
  const { icon: Icon, className } = STATUS[result.fail || result.overPrice ? 'fail' : result.status];
  return (
    <li className="flex items-start gap-1">
      <button type="button" aria-pressed={active} onClick={onChoose} className={cn('flex min-w-0 flex-1 items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors', active ? 'bg-brand-soft' : 'hover:bg-sunken')}>
        <Icon size={18} strokeWidth={2.4} className={cn('mt-0.5 shrink-0', className)} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-ink [overflow-wrap:anywhere]">{product.name}</span>
          <span className="mt-0.5 block text-[13px] text-ink-2">{summary(result, price, limit)}</span>
        </span>
        <span className="shrink-0 text-sm tabular-nums text-ink-2">{price ? baht(Math.round(price)) : 'ไม่มีราคา'}</span>
      </button>
      {product.url && <a href={product.url} target="_blank" rel="noreferrer" className="icon-btn mt-0.5" aria-label={`เปิดหน้าเว็บของ ${product.name}`}><ExternalLink size={15} /></a>}
    </li>
  );
}

/** One item of the TOR: what it needs, which products qualify, and the comparison of the chosen one. */
export default function TorItem({ entry, index, open, products, standard, basis, onToggle, onChange, onEdit }) {
  const { item, requirement, standardItem, chosen } = entry;
  const { guard } = useAccessGuard();
  const [showAll, setShowAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const ranked = useMemo(() => (open ? rankProducts(requirement, products) : []), [open, requirement, products]);
  const limit = requirement.priceFrom === 'standard' ? 'ราคากลาง' : 'งบ';
  const offerable = ranked.filter((r) => !r.fail && !r.overPrice);
  const passing = offerable.length;
  const listed = ranked.filter((r, i) => showAll || i < (passing ? Math.min(SHOWN, passing) : 3) || r.product.id === item.pick?.productId);
  const pick = (product) => onChange({ pick: item.pick?.productId === product.id ? null : { productId: product.id, price: product.price || '', edits: {} } });
  const state = chosen && (chosen.result.fail || chosen.result.overPrice ? 'fail' : chosen.result.status);
  const StateIcon = state && STATUS[state].icon;
  const panel = `tor-item-${item.id}`;

  return (
    <li className="py-1">
      <button type="button" aria-expanded={open} aria-controls={panel} onClick={onToggle} className="flex w-full items-start gap-3 rounded-lg px-1 py-3 text-left hover:bg-sunken/60 sm:px-2">
        <span className="w-5 shrink-0 text-[13px] leading-6 tabular-nums text-ink-3">{index + 1}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium leading-6 text-ink">{item.name}</span>
          <span className="mt-0.5 block text-[13px] text-ink-3">
            {item.qty.toLocaleString('th-TH')} {item.unit}{requirement.price ? ` · ${limit} ${baht(requirement.price)} ต่อ${item.unit || 'หน่วย'}` : ''}
          </span>
          {chosen
            ? <span className="mt-1 flex items-start gap-1.5 text-sm text-ink"><StateIcon size={16} strokeWidth={2.4} className={cn('mt-0.5 shrink-0', STATUS[state].className)} /> <span className="min-w-0 [overflow-wrap:anywhere]">{chosen.product.name}{chosen.price ? ` · ${baht(Math.round(withVat(chosen.price)))} บาท` : ''}</span></span>
            : <span className="mt-1 block text-sm text-ink-2">ยังไม่ได้เลือกรุ่น</span>}
        </span>
        <ChevronDown size={18} className={cn('mt-0.5 shrink-0 text-ink-3 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div id={panel} className="space-y-7 pb-8 pt-2 sm:pl-10">
          <div className="space-y-4">
            <Needs item={item} requirement={requirement} standardItem={standardItem} />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <label className="flex min-w-0 max-w-full flex-1 basis-80 items-center gap-2 text-[13px] text-ink-2">
                <span className="shrink-0">อ้างอิงเกณฑ์ ICT</span>
                <select value={standardItem?.no ?? ''} onChange={(e) => onChange({ std: Number(e.target.value) || null })} className="field min-w-0 flex-1">
                  <option value="">ไม่อ้างอิง</option>
                  {[...standard.items].sort((a, b) => (kindOfItem(b) === item.kind) - (kindOfItem(a) === item.kind)).map((s) => <option key={s.no} value={s.no}>ข้อ {s.no} {s.name}</option>)}
                </select>
              </label>
              <Button variant="outline" size="sm" onClick={onEdit}><Pencil size={14} /> แก้รายการ</Button>
            </div>
            <PassingCpus item={{ kind: item.kind, name: item.name, specs: requirement.specs }} />
          </div>

          <section aria-label="รุ่นที่เสนอได้">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className="text-[13px] font-medium text-ink-2">
                {tally(ranked, offerable, item.kind)}
              </h4>
              <Button variant="outline" size="sm" onClick={() => guard(() => setAdding(true))}><Plus size={14} /> เพิ่มรุ่น</Button>
            </div>
            {listed.length > 0 && <ul className="mt-2 space-y-1">{listed.map((r) => <Candidate key={r.product.id} result={r} limit={limit} active={r.product.id === item.pick?.productId} onChoose={() => pick(r.product)} />)}</ul>}
            {ranked.length > listed.length || showAll ? <Button variant="ghost" size="sm" className="mt-1" onClick={() => setShowAll(!showAll)}>{showAll ? 'ย่อรายการ' : `ดูอีก ${ranked.length - listed.length} รุ่น`}</Button> : null}
          </section>

          {chosen && (
            <>
              <div className="max-w-xs">
                <NumberField label={`ราคาที่จะเสนอ ก่อน VAT ต่อ${item.unit || 'หน่วย'}`} unit="บาท" money value={item.pick.price} onChange={(price) => onChange({ pick: { ...item.pick, price } })} hint={chosen.price ? `รวม VAT ${baht(withVat(chosen.price))} บาท${requirement.price ? ` · ${limit}ไม่เกิน ${baht(beforeVat(requirement.price))} ก่อน VAT` : ''}` : undefined} />
              </div>
              <Comparison
                result={chosen.result} title={chosen.product.name} price={withVat(chosen.price)} basis={basis}
                heading={chosen.product.name} detail={summary(chosen.result, withVat(chosen.price), limit)}
                fileName={`ตารางเปรียบเทียบ ${item.name}`}
                onEdit={(i, change) => onChange({ pick: { ...item.pick, edits: { ...item.pick.edits, [i]: change } } })}
                onReset={(i) => onChange({ pick: { ...item.pick, edits: Object.fromEntries(Object.entries(item.pick.edits).filter(([key]) => Number(key) !== i)) } })}
              />
            </>
          )}
        </div>
      )}
      {adding && <ProductDialog initial={{ kind: item.kind === 'other' ? '' : item.kind }} onSaved={(p) => onChange({ pick: { productId: p.id, price: p.price || '', edits: {} } })} onClose={() => setAdding(false)} />}
    </li>
  );
}
