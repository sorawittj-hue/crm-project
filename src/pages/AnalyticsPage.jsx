import { useMemo, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import DateRangePicker from '../components/ui/DateRangePicker';
import { Button } from '../components/ui/Button';
import OverviewTab from '../components/analytics/OverviewTab';
import FunnelTab from '../components/analytics/FunnelTab';
import TeamTab from '../components/analytics/TeamTab';
import SegmentsTab from '../components/analytics/SegmentsTab';
import { useAuth } from '../hooks/useAuth';
import { useCustomers } from '../hooks/useCustomers';
import { useDeals } from '../hooks/useDeals';
import { useSheetCheck } from '../hooks/useSheetCheck';
import { useTeam } from '../hooks/useTeam';
import { useMyProfile } from '../hooks/useUserProfiles';
import { useAppStore } from '../store/useAppStore';
import { STAGE_LABELS } from '../lib/constants';
import { formatCurrency } from '../lib/formatters';
import { cn } from '../lib/utils';
import { downloadCsv } from '../utils/exportUtils';
import { buildPipelineIntelligence } from '../utils/salesIntelligence';
import { addFileSales, buildSalesReport, resolveRange } from '../utils/salesReport';
import { toISODate } from '../utils/workQueue';

const EMPTY = [];
const TABS = [
  ['overview', 'ภาพรวม'],
  ['funnel', 'ขั้นตอนและเหตุผล'],
  ['team', 'ทีม'],
  ['segments', 'กลุ่มลูกค้า'],
];

function Figure({ label, value, note, tone }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-ink-3">{label}</dt>
      <dd className="number-display mt-1.5 text-[32px] text-ink">{value}</dd>
      {note && <dd className={cn('mt-1.5 text-xs', tone || 'text-ink-3')}>{note}</dd>}
    </div>
  );
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const { data: profile } = useMyProfile(user?.id);
  const { data: deals = EMPTY, isLoading: dealsLoading } = useDeals();
  const { data: team = EMPTY, isLoading: teamLoading } = useTeam();
  const { data: customers = EMPTY } = useCustomers();
  const { monthlyTarget } = useAppStore();

  const [tab, setTab] = useState('overview');
  const [preset, setPreset] = useState('6months');
  const [custom, setCustom] = useState({ from: '', to: '' });

  // A member only sees their own deals, so their own target is the fair comparison
  const teamTarget = team.reduce((s, m) => s + (Number(m.goal) || 0), 0) || monthlyTarget;
  const target = profile?.role === 'member' ? Number(profile.personal_target) || 0 : teamTarget;

  const range = useMemo(() => resolveRange(preset, new Date(), custom), [preset, custom]);
  const thisYear = new Date().getFullYear();
  const fileNow = useSheetCheck(thisYear)?.months;
  const fileBefore = useSheetCheck(thisYear - 1)?.months;
  const report = useMemo(() => buildSalesReport({ deals, customers, team, range }), [deals, customers, team, range]);
  const fromFile = useMemo(() => {
    const fileMonths = [...(fileBefore || EMPTY), ...(fileNow || EMPTY)];
    return fileMonths.length ? addFileSales({ history: report.history, preset, range, fileMonths }) : null;
  }, [report, preset, range, fileBefore, fileNow]);
  const soldThisMonth = fromFile?.history.at(-1).sales;
  const intelligence = useMemo(() => buildPipelineIntelligence(deals, { monthlyGoal: target, wonThisMonth: soldThisMonth, now: new Date() }), [deals, target, soldThisMonth]);

  if (dealsLoading || teamLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-ink-3">
        <Loader2 className="animate-spin" size={18} /> กำลังรวมตัวเลข
      </div>
    );
  }

  const change = report.previousWonValue > 0 ? Math.round(((report.wonValue - report.previousWonValue) / report.previousWonValue) * 100) : null;
  const closedCount = report.won.length + report.lost.length;

  const exportCsv = () =>
    downloadCsv(
      [...report.won, ...report.lost, ...report.open].map((d) => ({
        'ชื่อดีล': d.title || '',
        'บริษัท': d.company || '',
        'มูลค่า': Number(d.value) || 0,
        'ขั้นตอน': STAGE_LABELS[d.stage] || d.stage,
        'โอกาสปิด (%)': d.probability ?? '',
        'วันที่คาดว่าจะปิด': (d.expected_close_date || '').slice(0, 10),
        'วันที่ปิดจริง': (d.actual_close_date || '').slice(0, 10),
      })),
      `report_${toISODate(new Date())}`,
    );

  return (
    <div className="space-y-8">
      <PageHeader
        title="รายงาน"
        className="mb-0"
        rightContent={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangePicker value={preset} onChange={setPreset} custom={custom} onCustomChange={setCustom} />
            <Button variant="outline" size="sm" onClick={exportCsv}><Download size={15} /> ส่งออก CSV</Button>
          </div>
        }
      />

      <dl className="grid grid-cols-2 gap-x-8 gap-y-7 lg:grid-cols-5">
        {fromFile && fromFile.total !== null ? (
          <Figure label="ยอดขายจากไฟล์" value={formatCurrency(fromFile.total)} note={`ปิดได้ ${report.won.length} ดีล ${formatCurrency(report.wonValue)}`} />
        ) : <Figure
          label="ปิดได้"
          value={formatCurrency(report.wonValue)}
          note={change === null ? `${report.won.length} ดีล` : `${change > 0 ? '+' : ''}${change}% จากช่วงก่อนหน้า`}
          tone={change === null ? null : change >= 0 ? 'text-good' : 'text-bad'}
        />}
        <Figure label="อัตราปิดได้" value={report.winRate === null ? '–' : `${report.winRate}%`} note={closedCount ? `${report.won.length} จาก ${closedCount} ดีลที่จบแล้ว` : 'ยังไม่มีดีลที่จบ'} />
        <Figure label="มูลค่าเฉลี่ยต่อดีล" value={report.averageDeal === null ? '–' : formatCurrency(report.averageDeal)} note="เฉพาะที่ปิดได้" />
        <Figure label="ใช้เวลาปิด" value={report.medianDays === null ? '–' : `${report.medianDays} วัน`} note="ค่ากลาง ตั้งแต่สร้างดีล" />
        <Figure label="ยังเปิดอยู่ตอนนี้" value={formatCurrency(report.openValue)} note={`${report.open.length} ดีล ตามโอกาสปิด ${formatCurrency(report.weightedOpen)}`} />
      </dl>

      <div className="flex gap-6 overflow-x-auto border-b border-line no-scrollbar" role="tablist" aria-label="หัวข้อรายงาน">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn('-mb-px whitespace-nowrap border-b-2 py-2.5 text-sm transition-colors', tab === id ? 'border-brand font-medium text-ink' : 'border-transparent text-ink-3 hover:text-ink')}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="[&>div>div:first-child>.section]:border-t-0 [&>div>div:first-child>.section]:pt-0 [&>div>.section:first-child]:border-t-0 [&>div>.section:first-child]:pt-0">
      {tab === 'overview' && <OverviewTab report={report} fileHistory={fromFile?.history} intelligence={intelligence} target={target} />}
      {tab === 'funnel' && <FunnelTab report={report} />}
      {tab === 'team' && <TeamTab report={report} />}
      {tab === 'segments' && <SegmentsTab key={preset} report={report} target={target} />}
      </div>
    </div>
  );
}
