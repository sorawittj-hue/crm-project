import { useEffect, useMemo, useState } from 'react';
import { Loader2, Trophy } from 'lucide-react';
import { useDeals } from '../hooks/useDeals';
import { useTeam } from '../hooks/useTeam';
import { useActivities } from '../hooks/useActivities';
import { useCommandCenterStats } from '../hooks/useCommandCenterStats';
import { useDealWorkflow } from '../hooks/useDealWorkflow';
import { useAuth } from '../hooks/useAuth';
import { useMyProfile } from '../hooks/useUserProfiles';
import { useSalesSheet, useSheetMonth } from '../hooks/useSalesSheet';
import { useSheetWork } from '../hooks/useSheetCheck';
import { useAppStore } from '../store/useAppStore';
import { Button } from '../components/ui/Button';
import QuickWinModal from '../components/pipeline/QuickWinModal';
import WorkQueue from '../components/today/WorkQueue';
import TaskDialog from '../components/today/TaskDialog';
import { AgendaPanel, PipelinePanel, RenewalsPanel, RevenuePanel, TargetPanel, TeamPanel } from '../components/today/TodayPanels';
import { parseYearMonth } from '../lib/utils';
import { sheetMonths } from '../utils/salesSheet';
import { buildAgenda, buildWorkQueue, countDoneToday } from '../utils/workQueue';

const EMPTY = [];
const greeting = (now) => (now.getHours() < 12 ? 'สวัสดีตอนเช้า' : now.getHours() < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น');
const isOpen = (d) => d.stage !== 'won' && d.stage !== 'lost';
const sumValue = (list) => list.reduce((s, d) => s + (Number(d.value) || 0), 0);

const inMonth = (raw, now) => {
  const p = parseYearMonth(raw);
  return Boolean(p) && p.month === now.getMonth() && p.year === now.getFullYear();
};
const wonInMonth = (deals, now) =>
  deals.filter((d) => d.stage === 'won' && inMonth(d.actual_close_date || d.updated_at || d.created_at, now));

function summarizeMember(member, deals, now) {
  const own = deals.filter((d) => d.assigned_to === member.id);
  const wonCount = own.filter((d) => d.stage === 'won').length;
  const closedCount = own.filter((d) => !isOpen(d)).length;
  const open = own.filter(isOpen);
  return {
    id: member.id,
    name: member.name,
    goal: Number(member.goal) || 0,
    won: sumValue(wonInMonth(own, now)),
    openCount: open.length,
    openValue: sumValue(open),
    winRate: closedCount ? Math.round((wonCount / closedCount) * 100) : null,
  };
}

export default function CommandCenterPage() {
  const { user } = useAuth();
  const { data: profile } = useMyProfile(user?.id);
  const dealsQuery = useDeals();
  const teamQuery = useTeam();
  const { data: activities = EMPTY } = useActivities();
  const { monthlyTarget } = useAppStore();
  const { guard } = useDealWorkflow();

  const [pickedScope, setScope] = useState(null);
  const [memberId, setMemberId] = useState('');
  const [dialog, setDialog] = useState(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const firstName = (profile?.full_name || user?.user_metadata?.full_name || '').trim().split(/\s+/)[0];
  const deals = dealsQuery.data || EMPTY;
  const team = teamQuery.data || EMPTY;
  // Team, personal and employee targets are three separate numbers
  const teamTarget = team.reduce((s, m) => s + (Number(m.goal) || 0), 0) || monthlyTarget;
  const personalTarget = Number(profile?.personal_target) || 0;
  // Someone who only set a personal target starts on their own numbers
  const scope = pickedScope ?? (personalTarget > 0 && !teamTarget ? 'mine' : 'team');
  const member = scope === 'team' ? team.find((m) => m.id === memberId) : null;

  // Real sales from the linked file come before won deals. A single employee is only known by deals.
  const sheetMonth = useSheetMonth(now);
  const actual = member ? null : sheetMonth[scope];
  const work = useSheetWork();
  const target = actual?.target || (scope === 'mine' ? personalTarget : member ? Number(member.goal) || 0 : teamTarget);

  const assignee = scope === 'mine' ? user?.id : member?.id;
  const visibleDeals = useMemo(() => (assignee ? deals.filter((d) => d.assigned_to === assignee) : deals), [deals, assignee]);
  const visibleActivities = useMemo(() => {
    if (!assignee) return activities;
    const ids = new Set(visibleDeals.map((d) => d.id));
    return activities.filter((a) => ids.has(a.deal_id) || (scope === 'mine' && !a.deal_id));
  }, [activities, visibleDeals, assignee, scope]);

  const stats = useCommandCenterStats(visibleDeals, target);
  const queue = useMemo(() => buildWorkQueue({ deals: visibleDeals, activities: visibleActivities, now }), [visibleDeals, visibleActivities, now]);
  const agenda = useMemo(() => buildAgenda({ deals: visibleDeals, activities: visibleActivities, now }), [visibleDeals, visibleActivities, now]);
  const members = useMemo(
    () => team.map((m) => summarizeMember(m, deals, now)).sort((a, b) => b.won - a.won || b.openValue - a.openValue),
    [team, deals, now],
  );

  const thisYear = now.getFullYear();
  const { data: sheet } = useSalesSheet(thisYear);
  const { data: lastSheet } = useSalesSheet(thisYear - 1, { enabled: now.getMonth() < 5 });
  const revenue = useMemo(() => {
    const years = member ? {} : { [thisYear]: sheetMonths(sheet, scope), [thisYear - 1]: sheetMonths(lastSheet, scope) };
    return (stats?.revenueStream || EMPTY).map((m) => ({ ...m, actual: years[m.year]?.[m.month]?.amount ?? m.actual }));
  }, [stats, sheet, lastSheet, scope, member, thisYear]);

  if (dealsQuery.isLoading || teamQuery.isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-ink-3">
        <Loader2 className="animate-spin" size={18} /> กำลังจัดคิววันนี้
      </div>
    );
  }
  if (dealsQuery.isError || teamQuery.isError) {
    return (
      <section className="card mx-auto mt-16 max-w-md p-8 text-center">
        <h1 className="text-lg font-semibold text-ink">โหลดข้อมูลไม่สำเร็จ</h1>
        <p className="mt-1 text-sm text-ink-3">ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง</p>
        <Button
          className="mt-4"
          onClick={() => {
            dealsQuery.refetch();
            teamQuery.refetch();
          }}
        >
          ลองอีกครั้ง
        </Button>
      </section>
    );
  }

  const won = actual?.amount ?? sumValue(wonInMonth(visibleDeals, now));
  // Won deals that are not in the file yet will be there by the end of the month
  const waiting = actual ? work.months.find((m) => m.month === now.getMonth() + 1 && m.year === thisYear)?.waitingTotal || 0 : 0;
  const expected =
    won +
    waiting +
    visibleDeals
      .filter((d) => isOpen(d) && inMonth(d.expected_close_date, now))
      .reduce((s, d) => s + ((Number(d.value) || 0) * (Number(d.probability) || 0)) / 100, 0);

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="mr-auto">
          <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.01em] text-ink">{greeting(now)}{firstName && ` ${firstName}`}</h1>
          <p className="mt-1 text-sm text-ink-3">{now.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="seg" role="group" aria-label="ขอบเขตข้อมูล">
            <button type="button" aria-pressed={scope === 'team'} onClick={() => setScope('team')}>ทั้งทีม</button>
            <button type="button" aria-pressed={scope === 'mine'} onClick={() => setScope('mine')}>ของฉัน</button>
          </div>
          {scope === 'team' && team.length > 1 && (
            <select aria-label="เลือกพนักงาน" value={memberId} onChange={(e) => setMemberId(e.target.value)} className="field h-9 w-auto text-[13px]">
              <option value="">พนักงานทุกคน</option>
              {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          )}
          <Button variant="outline" size="sm" onClick={() => guard(() => setDialog('win'))}>
            <Trophy size={15} /> บันทึกยอดที่ปิดแล้ว
          </Button>
        </div>
      </header>

      <div className="grid items-start gap-x-14 gap-y-10 xl:grid-cols-[minmax(0,1fr)_340px]">
        <WorkQueue items={queue} doneToday={countDoneToday(visibleActivities, now)} />
        <div className="space-y-8 max-xl:grid max-xl:items-start max-xl:gap-8 max-xl:space-y-0 md:max-xl:grid-cols-2">
          <TargetPanel mine={scope === 'mine'} target={target} won={won} expected={expected} now={now} fromFile={Boolean(actual)} work={work} />
          <AgendaPanel groups={agenda} now={now} onAddTask={() => guard(() => setDialog('task'))} />
        </div>
      </div>

      <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-2">
        <PipelinePanel deals={visibleDeals} />
        <RevenuePanel months={revenue} target={target} />
        {scope === 'team' && members.length > 1 && <TeamPanel members={members} onSelect={setMemberId} />}
        <RenewalsPanel deals={stats?.renewalDeals || EMPTY} />
      </div>

      <TaskDialog open={dialog === 'task'} deals={visibleDeals} onClose={() => setDialog(null)} />
      <QuickWinModal open={dialog === 'win'} onOpenChange={(v) => setDialog(v ? 'win' : null)} />
    </div>
  );
}
