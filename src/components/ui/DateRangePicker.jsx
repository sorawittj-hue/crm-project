const PRESETS = [
  ['thisMonth', 'เดือนนี้'],
  ['lastMonth', 'เดือนก่อน'],
  ['30days', '30 วันล่าสุด'],
  ['3months', '3 เดือนล่าสุด'],
  ['6months', '6 เดือนล่าสุด'],
  ['thisYear', 'ปีนี้'],
  ['all', 'ทั้งหมด'],
  ['custom', 'กำหนดเอง'],
];

export default function DateRangePicker({ value, onChange, custom, onCustomChange }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="ช่วงเวลา" value={value} onChange={(e) => onChange(e.target.value)} className="field h-9 w-auto pr-8 text-[13px]">
        {PRESETS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
      {value === 'custom' && (
        <>
          <input type="date" aria-label="ตั้งแต่วันที่" max={custom.to || undefined} value={custom.from} onChange={(e) => onCustomChange({ ...custom, from: e.target.value })} className="field h-9 w-auto text-[13px]" />
          <span className="text-ink-3">ถึง</span>
          <input type="date" aria-label="ถึงวันที่" min={custom.from || undefined} value={custom.to} onChange={(e) => onCustomChange({ ...custom, to: e.target.value })} className="field h-9 w-auto text-[13px]" />
        </>
      )}
    </div>
  );
}
