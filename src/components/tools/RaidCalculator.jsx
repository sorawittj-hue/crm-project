import { useState } from 'react';
import { RAID_LEVELS, sizeRaid } from '../../utils/toolMath';
import { cn } from '../../lib/utils';
import { NumberField } from './fields';

const size = (gb) => (gb >= 1000 ? `${(gb / 1000).toLocaleString('th-TH', { maximumFractionDigits: 2 })} TB` : `${gb.toLocaleString('th-TH')} GB`);

function survivesText(result) {
  if (result.survives === 0) return 'เสียไม่ได้เลย';
  return result.survivesUpTo > 1 ? `1 ลูกแน่นอน สูงสุด ${result.survivesUpTo}` : `${result.survives} ลูก`;
}

/** Every level side by side, so the trade-off is visible without clicking through. */
export default function RaidCalculator() {
  const [capacity, setCapacity] = useState('1000');
  const [drives, setDrives] = useState('4');
  const count = Math.floor(Number(drives) || 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:max-w-lg sm:grid-cols-2">
        <NumberField label="ความจุต่อลูก" unit="GB" value={capacity} onChange={setCapacity} />
        <NumberField label="จำนวนดิสก์" unit="ลูก" step="1" value={drives} onChange={setDrives} />
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-[680px] text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="pb-2">ระดับ</th>
              <th className="w-1/4 px-4 pb-2">ใช้ได้จริง</th>
              <th className="pb-2">ดิสก์เสียได้</th>
              <th className="pb-2">อ่าน</th>
              <th className="pb-2">เขียน</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {RAID_LEVELS.map((level) => {
              const result = sizeRaid(level.id, count, Number(capacity));
              return (
                <tr key={level.id} className={cn(result.problem && 'text-ink-3')}>
                  <td className="py-3 pr-4">
                    <p className={cn('font-medium', !result.problem && 'text-ink')}>{level.title}</p>
                    <p className="text-[13px] text-ink-3">{level.summary}</p>
                  </td>
                  {result.problem ? (
                    <td colSpan={4} className="px-4 py-3 text-[13px]">{result.problem}</td>
                  ) : (
                    <>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-ink">{size(result.usable)}</span>
                        <span className="ml-2 text-[13px] text-ink-3">{result.efficiency}%</span>
                        <span className="mt-1.5 block h-2 rounded-r bg-sunken"><span className="block h-full rounded-r bg-stage-contact" style={{ width: `${result.efficiency}%` }} /></span>
                      </td>
                      <td className={cn('py-3 pr-4', result.survives === 0 ? 'font-medium text-bad' : 'text-ink-2')}>{survivesText(result)}</td>
                      <td className="py-3 pr-4 text-ink-2">{level.read}</td>
                      <td className="py-3 text-ink-2">{level.write}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] text-ink-3">RAID ช่วยให้ระบบทำงานต่อเมื่อดิสก์เสีย แต่ไม่ใช่การสำรองข้อมูล ควรเสนอระบบสำรองคู่กันเสมอ</p>
    </div>
  );
}
