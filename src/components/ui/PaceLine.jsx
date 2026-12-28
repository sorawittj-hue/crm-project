import { cn } from '../../lib/utils';

/**
 * Progress towards a goal as one thin line. `pace` (0-100) marks where today sits in the
 * period, so being ahead or behind is visible without reading a number.
 */
export default function PaceLine({ percent, pace, className, label = 'ถึงวันนี้ควรอยู่ตรงนี้' }) {
  const shown = Math.min(100, Math.max(0, percent || 0));
  return (
    <div className={cn('relative h-1.5 rounded-full bg-ink/[0.08]', className)}>
      <div className="h-full origin-left animate-grow rounded-full bg-chart transition-[width] duration-500" style={{ width: `${shown}%` }} />
      {pace > 0 && pace < 100 && (
        <span title={label} className="absolute -top-1 h-3.5 w-0.5 -translate-x-1/2 rounded-full bg-ink ring-2 ring-surface" style={{ left: `${pace}%` }} />
      )}
    </div>
  );
}
