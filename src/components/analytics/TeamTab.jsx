import { useState } from 'react';
import { formatCurrency } from '../../lib/formatters';
import { cn } from '../../lib/utils';
import { Empty, Panel } from './parts';
import RepDrilldown from './RepDrilldown';

export default function TeamTab({ report }) {
  const [memberId, setMemberId] = useState(null);
  const { members } = report;
  const max = Math.max(1, ...members.map((m) => m.won));

  return (
    <>
      <Panel title="ผลงานรายคน" note="ยอดปิดได้นับตามช่วงที่เลือก ส่วนเทียบเป้าเป็นของเดือนนี้ กดที่ชื่อเพื่อดูดีล">
        {members.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="pb-2">ชื่อ</th>
                  <th className="w-1/3 px-4 pb-2">ปิดได้</th>
                  <th className="pb-2 !text-right">เป้าเดือนนี้</th>
                  <th className="pb-2 !text-right">อัตราปิดได้</th>
                  <th className="pb-2 !text-right">ยังเปิดอยู่</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3">
                      <button type="button" onClick={() => setMemberId(m.id)} className="text-left font-medium text-ink hover:text-brand">{m.name}</button>
                      {m.role && <p className="text-xs text-ink-3">{m.role}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-3">
                        <span className="h-2 rounded-r bg-stage-contact" style={{ width: `${(m.won / max) * 60}%`, minWidth: m.won ? 3 : 0 }} />
                        <span className="font-medium text-ink">{formatCurrency(m.won)}</span>
                        <span className="text-[13px] text-ink-3">{m.wonCount} ดีล</span>
                      </span>
                    </td>
                    <td className={cn('py-3 text-right', m.goalPercent >= 100 ? 'font-medium text-good' : 'text-ink-2')}>{m.goalPercent === null ? 'ไม่ได้ตั้ง' : `${m.goalPercent}%`}</td>
                    <td className="py-3 text-right text-ink-2">{m.winRate === null ? '–' : `${m.winRate}%`}</td>
                    <td className="py-3 text-right text-ink-2">{formatCurrency(m.open)} <span className="text-ink-3">({m.openCount})</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>เพิ่มสมาชิกทีมในหน้าตั้งค่า แล้วผลงานรายคนจะขึ้นที่นี่</Empty>
        )}
      </Panel>
      <RepDrilldown member={members.find((m) => m.id === memberId)} onClose={() => setMemberId(null)} />
    </>
  );
}
