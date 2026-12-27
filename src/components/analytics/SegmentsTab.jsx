import { useState } from 'react';
import { formatCurrency } from '../../lib/formatters';
import { BarList, Empty, Panel } from './parts';

const rowsOf = (groups, limit = 8) =>
  groups
    .filter((g) => g.won > 0 || g.open > 0)
    .slice(0, limit)
    .map((g) => ({ key: g.name, label: g.name, value: g.won, detail: `${g.customers} ราย · เปิดอยู่ ${formatCurrency(g.open)}` }));

function Segment({ title, groups }) {
  const rows = rowsOf(groups);
  return (
    <Panel title={title} note="ยอดที่ปิดได้ในช่วงที่เลือก">
      {rows.length ? <BarList rows={rows} /> : <Empty>ยังไม่มีข้อมูลในช่วงนี้</Empty>}
    </Panel>
  );
}

function Slider({ label, value, display, ...props }) {
  return (
    <label className="block">
      <span className="flex justify-between text-[13px] text-ink-2">
        {label} <span className="font-semibold tabular-nums text-ink">{display}</span>
      </span>
      <input type="range" value={value} className="mt-1.5 w-full" {...props} />
    </label>
  );
}

function WhatIf({ report, target }) {
  const [rate, setRate] = useState(report.winRate ?? 40);
  const [size, setSize] = useState(report.averageDeal ?? 200000);
  const [count, setCount] = useState(Math.min(100, Math.max(1, report.open.length || 20)));
  const income = count * size * (rate / 100);
  const needed = target > 0 && size > 0 && rate > 0 ? Math.ceil(target / (size * (rate / 100))) : null;
  const maxSize = Math.max(5_000_000, Math.ceil((report.averageDeal || 0) / 1_000_000) * 2_000_000);

  return (
    <Panel title="ลองปรับตัวเลขดู" note="เริ่มจากค่าจริงของคุณ เลื่อนเพื่อดูว่ายอดจะเปลี่ยนแค่ไหน">
      <div className="space-y-5">
        <Slider label="อัตราปิดได้" display={`${rate}%`} min={1} max={100} value={rate} onChange={(e) => setRate(Number(e.target.value))} />
        <Slider label="มูลค่าเฉลี่ยต่อดีล" display={formatCurrency(size)} min={10000} max={maxSize} step={10000} value={size} onChange={(e) => setSize(Number(e.target.value))} />
        <Slider label="จำนวนดีลที่ดูแล" display={`${count} ดีล`} min={1} max={100} value={count} onChange={(e) => setCount(Number(e.target.value))} />
      </div>
      <div className="mt-5 border-t border-line pt-4">
        <p className="text-[13px] text-ink-3">ยอดที่น่าจะได้</p>
        <p className="number-display text-3xl text-ink">{formatCurrency(income)}</p>
        {target > 0 && (
          <p className="mt-2 text-[13px] text-ink-2">
            {Math.round((income / target) * 100)}% ของเป้าเดือน {formatCurrency(target)}
            {needed && ` · ต้องมี ${needed} ดีลจึงจะถึงเป้าด้วยอัตรานี้`}
          </p>
        )}
      </div>
    </Panel>
  );
}

export default function SegmentsTab({ report, target }) {
  const byGrade = report.byGrade.map((g) => ({ ...g, name: `เกรด ${g.name}` }));
  return (
    <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-2">
      <Segment title="ตามอุตสาหกรรม" groups={report.byIndustry} />
      <WhatIf report={report} target={target} />
      <Segment title="ตามเกรดลูกค้า" groups={byGrade} />
      <Segment title="ตามระดับลูกค้า" groups={report.byTier} />
    </div>
  );
}
