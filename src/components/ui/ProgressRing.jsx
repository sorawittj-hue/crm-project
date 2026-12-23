/** Share of a goal as a ring, for dark `hero` surfaces. The number stays readable past 100%. */
export default function ProgressRing({ percent, size = 56, stroke = 6 }) {
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const shown = Math.min(100, Math.max(0, percent));
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.16)" strokeWidth={stroke} />
        {shown > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#4ADE94" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(shown / 100) * length} ${length}`} />}
      </svg>
      <span className="absolute font-semibold tabular-nums text-white" style={{ fontSize: Math.round(size * 0.235) }}>{Math.round(percent)}%</span>
    </span>
  );
}
