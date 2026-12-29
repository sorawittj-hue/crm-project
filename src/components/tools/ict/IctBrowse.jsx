import { useMemo, useState } from 'react';
import { ArrowLeft, Copy, Search } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { kindOfItem, kindsIn, passingCpus } from '../../../utils/ictCheck';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';

const CPUS_SHOWN = 8; // Of each brand
const priceOf = (item) => (item.price ? `${item.price.toLocaleString('th-TH')} บาท${item.per || ''}` : 'ไม่ระบุราคา');

function Cpus({ item }) {
  const [all, setAll] = useState(false);
  const cpus = useMemo(() => passingCpus(item), [item]);
  if (!cpus.length) return null;
  const brands = [['Intel', 'intel'], ['AMD', 'amd']].map(([label, brand]) => [label, cpus.filter((c) => c.brand === brand)]).filter(([, list]) => list.length);
  return (
    <div className="mt-6">
      <h4 className="text-[13px] font-medium text-ink-2">CPU รุ่นที่ผ่านข้อนี้</h4>
      <dl className="mt-1 space-y-1 text-sm leading-relaxed">
        {brands.map(([brand, list]) => (
          <div key={brand} className="flex gap-3">
            <dt className="w-10 shrink-0 text-ink-3">{brand}</dt>
            <dd className="min-w-0 text-ink">{(all ? list : list.slice(0, CPUS_SHOWN)).map((c) => c.name).join(', ')}</dd>
          </div>
        ))}
      </dl>
      {brands.some(([, list]) => list.length > CPUS_SHOWN) && <button type="button" className="link mt-1.5 text-[13px]" onClick={() => setAll(!all)}>{all ? 'ย่อ' : `ดูทั้งหมด ${cpus.length} รุ่น`}</button>}
      <p className="mt-1.5 text-xs text-ink-3">เฉพาะรุ่นที่ระบบรู้จัก รุ่นอื่นอาจผ่านได้เหมือนกัน</p>
    </div>
  );
}

function Detail({ item, onBack, onCheck }) {
  const { success, error } = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText([item.name, `ราคากลาง ${priceOf(item)}`, ...item.specs.map((s) => `- ${s}`)].join('\n'));
      success('คัดลอกสเปกแล้ว');
    } catch {
      error('คัดลอกไม่ได้ เบราว์เซอร์ไม่อนุญาต');
    }
  };
  return (
    <article className="min-w-0">
      <Button variant="ghost" size="sm" className="-ml-3 mb-2 lg:hidden" onClick={onBack}><ArrowLeft size={15} /> กลับไปรายการ</Button>
      <p className="text-[13px] text-ink-3">ข้อ {item.no}</p>
      <h3 className="text-lg font-semibold leading-snug text-ink">{item.name}</h3>
      <p className="mt-1 text-sm text-ink-2"><span className="number-display text-xl text-ink">{item.price?.toLocaleString('th-TH') || '-'}</span> บาท{item.per} รวม VAT{item.priceNote && ` · ${item.priceNote}`}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {item.specs.length > 0 && <Button size="sm" onClick={() => onCheck(item.no, kindOfItem(item))}>เช็กสินค้ากับข้อนี้</Button>}
        <Button variant="outline" size="sm" onClick={copy}><Copy size={14} /> คัดลอกสเปก</Button>
      </div>
      {item.specs.length > 0 ? (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {item.specs.map((spec) => <li key={spec} className="whitespace-pre-line py-2.5 text-sm leading-relaxed text-ink">{spec}</li>)}
        </ul>
      ) : <p className="mt-4 text-sm text-ink-2">เกณฑ์ข้อนี้กำหนดแค่ชื่อรายการกับราคา</p>}
      {item.note && <p className="mt-3 text-[13px] leading-relaxed text-ink-2">หมายเหตุ: {item.note}</p>}
      <Cpus key={item.no} item={item} />
    </article>
  );
}

/** Read the standard: find an item, copy its minimum spec, see which processors qualify. */
export default function IctBrowse({ standard, kind, itemNo, onKind, onItem, onCheck }) {
  const [query, setQuery] = useState('');
  const kinds = useMemo(() => kindsIn(standard), [standard]);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const items = standard.items.filter((item) => {
    if (kind && kindOfItem(item) !== kind) return false;
    const text = `${item.no} ${item.name} ${item.price} ${item.specs.join(' ')}`.toLowerCase();
    return words.every((w) => text.includes(w.replace(/(\d),(?=\d{3})/g, '$1')));
  });
  const chosen = standard.items.find((i) => i.no === itemNo);
  const item = chosen || items[0];

  return (
    <div className="space-y-6">
      <div className={cn('gap-3 sm:grid-cols-[minmax(0,1fr)_220px]', chosen ? 'hidden lg:grid' : 'grid')}>
        <label className="relative">
          <span className="sr-only">ค้นหาในเกณฑ์</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); if (chosen) onItem(null); }} placeholder="ค้นหาชื่อ สเปก หรือราคา" className="field pl-9" />
        </label>
        <select aria-label="ประเภท" value={kind} onChange={(e) => onKind(e.target.value)} className="field">
          <option value="">ทุกประเภท</option>
          {kinds.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>

      {items.length === 0 && !chosen ? <p className="text-sm text-ink-2">ไม่พบรายการที่ค้นหา</p> : (
        <div className="grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
          <ul className={cn('space-y-0.5 lg:block lg:max-h-[70vh] lg:overflow-y-auto lg:pr-1', chosen && 'hidden')}>
            {items.map((i) => (
              <li key={i.no}>
                <button type="button" aria-pressed={i === item} onClick={() => onItem(i.no)} className={cn('flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors', i === item ? 'lg:bg-brand-soft' : 'hover:bg-sunken')}>
                  <span className="w-5 shrink-0 text-[13px] leading-5 tabular-nums text-ink-3">{i.no}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-ink">{i.name}</span>
                    <span className="mt-0.5 block text-[13px] tabular-nums text-ink-3">{priceOf(i)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {item && <div className={cn(!chosen && 'hidden lg:block')}><Detail item={item} onBack={() => onItem(null)} onCheck={onCheck} /></div>}
        </div>
      )}

      {standard.notes?.length > 0 && !chosen && (
        <div className="section space-y-1">
          {standard.notes.map((note) => (
            <details key={note.title} className="group">
              <summary className="cursor-pointer rounded-lg py-2 text-sm font-medium text-ink">{note.title}</summary>
              <ol className="list-decimal space-y-2 pb-4 pl-6 text-sm leading-relaxed text-ink-2">
                {note.points.map((point) => <li key={point} className="whitespace-pre-line">{point}</li>)}
              </ol>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
