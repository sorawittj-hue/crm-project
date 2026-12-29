import { useMemo, useState } from 'react';
import { passingCpus } from '../../../utils/ictCheck';

const CPUS_SHOWN = 8; // Of each brand

/** Processors that meet every processor line of an item. Shows nothing when the item has none. */
export default function PassingCpus({ item, className = '' }) {
  const [all, setAll] = useState(false);
  const { kind, name, specs } = item;
  const cpus = useMemo(() => passingCpus({ kind, name, specs }), [kind, name, specs]);
  if (!cpus.length) return null;
  const brands = [['Intel', 'intel'], ['AMD', 'amd']].map(([label, brand]) => [label, cpus.filter((c) => c.brand === brand)]).filter(([, list]) => list.length);
  return (
    <div className={className}>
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
