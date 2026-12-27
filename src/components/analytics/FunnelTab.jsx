import { STAGE_COLORS, STAGE_LABELS } from '../../lib/constants';
import { formatCurrency } from '../../lib/formatters';
import { LOST_REASON_OPTIONS } from '../pipeline/closeReasons';
import { BarList, Empty, Panel } from './parts';

const lostLabel = (reason) =>
  !reason ? 'ไม่ได้ระบุเหตุผล' : LOST_REASON_OPTIONS.find((o) => o.value === reason)?.label || reason;

const reasonRows = (reasons, label) =>
  reasons.slice(0, 6).map((r) => ({ key: r.reason || 'none', label: label(r.reason), value: r.count, detail: formatCurrency(r.value) }));

export default function FunnelTab({ report }) {
  const { funnel } = report;
  const top = funnel[0].reached;
  const steps = funnel.filter((f) => f.passRate !== null);
  const weakest = steps.length ? steps.reduce((a, b) => (b.passRate < a.passRate ? b : a)) : null;
  const deals = (n) => `${n} ดีล`;

  return (
    <div className="space-y-10">
      <Panel
        title="ดีลไปถึงขั้นไหน"
        note={
          weakest && top > 0
            ? `ผ่านยากที่สุดคือขั้น${STAGE_LABELS[weakest.stage]} ${weakest.passRate}% (ไม่นับดีลที่ปิดไม่ได้)`
            : 'นับดีลที่เปิดอยู่และดีลที่ปิดได้ในช่วงที่เลือก'
        }
      >
        {top > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-[620px] text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="pb-2">ขั้น</th>
                  <th className="w-2/5 px-4 pb-2">ไปถึงขั้นนี้</th>
                  <th className="pb-2 !text-right">ผ่านจากขั้นก่อน</th>
                  <th className="pb-2 !text-right">อยู่ตรงนี้</th>
                  <th className="pb-2 !text-right">มูลค่า</th>
                  <th className="pb-2 !text-right">เงียบเฉลี่ย</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {funnel.map((f) => (
                  <tr key={f.stage}>
                    <td className="py-3 font-medium text-ink">{STAGE_LABELS[f.stage]}</td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-3">
                        <span className="h-5 rounded-r" style={{ width: `${(f.reached / top) * 80}%`, minWidth: f.reached ? 3 : 0, backgroundColor: STAGE_COLORS[f.stage] }} />
                        <span className="text-ink">{f.reached}</span>
                      </span>
                    </td>
                    <td className={`py-3 text-right ${f === weakest ? 'font-semibold text-bad' : 'text-ink-2'}`}>{f.passRate === null ? '' : `${f.passRate}%`}</td>
                    <td className="py-3 text-right text-ink-2">{f.count}</td>
                    <td className="py-3 text-right font-medium text-ink">{formatCurrency(f.value)}</td>
                    <td className="py-3 text-right text-ink-2">{f.quietDays === null ? '' : `${f.quietDays} วัน`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>ยังไม่มีดีลในช่วงนี้</Empty>
        )}
      </Panel>

      <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-2">
        <Panel title="ปิดได้เพราะอะไร" note={deals(report.won.length)}>
          {report.wonReasons.length ? <BarList rows={reasonRows(report.wonReasons, (r) => r || 'ไม่ได้ระบุเหตุผล')} format={deals} /> : <Empty>ยังไม่มีดีลที่ปิดได้ในช่วงนี้</Empty>}
        </Panel>
        <Panel title="ปิดไม่ได้เพราะอะไร" note={deals(report.lost.length)}>
          {report.lostReasons.length ? <BarList rows={reasonRows(report.lostReasons, lostLabel)} format={deals} /> : <Empty>ยังไม่มีดีลที่ปิดไม่ได้ในช่วงนี้</Empty>}
        </Panel>
      </div>
    </div>
  );
}
