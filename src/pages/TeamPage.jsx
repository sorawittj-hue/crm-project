import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Loader2, Settings } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import MemberPanel from '../components/team/MemberPanel';
import { Button } from '../components/ui/Button';
import ProgressRing from '../components/ui/ProgressRing';
import Tag from '../components/ui/Tag';
import { useAuth } from '../hooks/useAuth';
import { useMyProfile, useTeamOverview } from '../hooks/useUserProfiles';
import { companyInitials } from '../lib/companyMark';
import { formatCurrency } from '../lib/formatters';
import { cn } from '../lib/utils';
import { downloadCsv } from '../utils/exportUtils';
import { summarizeMember, summarizeTeam } from '../utils/teamOverview';
import { toISODate } from '../utils/workQueue';

const SORTS = {
  won: ['ยอดเดือนนี้', (a, b) => b.won - a.won || b.openValue - a.openValue],
  open: ['มูลค่าที่เปิดอยู่', (a, b) => b.openValue - a.openValue],
  attention: ['ต้องช่วยก่อน', (a, b) => b.overdue - a.overdue || b.flags.length - a.flags.length],
};
const seenText = (days) => (days === null ? 'ยังไม่เคยเข้าใช้' : days <= 0 ? 'เข้าใช้วันนี้' : days === 1 ? 'เข้าใช้เมื่อวาน' : `เข้าใช้ ${days} วันก่อน`);

function MemberRow({ member, max, onOpen }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="grid w-full gap-x-6 gap-y-3 px-5 py-4 text-left transition-colors hover:bg-sunken/60 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.6fr)_minmax(0,0.9fr)] md:items-center">
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">{companyInitials(member.name)}</span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-medium text-ink">{member.name}</span>
            <span className="block truncate text-[13px] text-ink-3">{seenText(member.seenDays)} · กิจกรรม 7 วัน {member.weekActivities}</span>
          </span>
        </span>
        <span className="min-w-0">
          <span className="flex items-baseline justify-between gap-3 text-[13px]">
            <span><span className="text-[15px] font-semibold tabular-nums text-ink">{formatCurrency(member.won)}</span> <span className="text-ink-3">ปิดได้ {member.wonCount} ดีล</span></span>
            <span className={cn('tabular-nums', member.percent >= 100 ? 'font-medium text-good' : 'text-ink-3')}>{member.percent === null ? 'ไม่ได้ตั้งเป้า' : `${member.percent}% ของ ${formatCurrency(member.target)}`}</span>
          </span>
          <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-sunken">
            <span className={cn('block h-full rounded-full', member.percent >= 100 ? 'bg-good-fill' : 'bg-brand')} style={{ width: `${member.percent === null ? (member.won / max) * 100 : Math.min(100, member.percent)}%` }} />
          </span>
        </span>
        <span className="flex items-baseline justify-between gap-3 text-[13px] md:block md:text-right">
          <span className="block text-[15px] font-medium tabular-nums text-ink">{formatCurrency(member.openValue)}</span>
          <span className="text-ink-3">เปิดอยู่ {member.openCount} ดีล{member.winRate !== null && ` · อัตราปิดได้ ${member.winRate}%`}</span>
        </span>
        {member.flags.length > 0 && <span className="flex flex-wrap gap-1.5 md:col-span-3 md:pl-[52px]">{member.flags.map((f) => <Tag key={f.text} tone={f.tone}>{f.text}</Tag>)}</span>}
      </button>
    </li>
  );
}

/** Everyone's numbers side by side, for the admin. Each person still works in their own account. */
export default function TeamPage() {
  const { user } = useAuth();
  const { data: profile, isLoading: profileLoading } = useMyProfile(user?.id);
  if (profileLoading) return <Loader2 className="mx-auto my-20 animate-spin text-ink-3" size={22} />;
  if (profile?.role !== 'admin') {
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <h1 className="text-lg font-semibold text-ink">หน้านี้สำหรับผู้ดูแล</h1>
        <p className="mt-2 text-sm text-ink-2">ดูผลงานของคุณเองได้ที่หน้ารายงาน</p>
        <Link to="/analytics" className="mt-4 inline-block text-sm font-medium text-brand hover:underline">ไปหน้ารายงาน</Link>
      </div>
    );
  }
  return <Overview />;
}

function Overview() {
  const { data: rows, isLoading, isError, refetch } = useTeamOverview();
  const [sort, setSort] = useState('won');
  const [open, setOpen] = useState(null);
  const members = useMemo(() => (rows || []).filter((r) => r.plan_type !== 'suspended').map((r) => summarizeMember(r)), [rows]);
  const team = summarizeTeam(members);
  const shown = [...members].sort(SORTS[sort][1]);
  const max = Math.max(1, ...members.map((m) => m.won));
  const change = team.won - team.wonLastMonth;

  const exportCsv = () => downloadCsv(shown.map((m) => ({
    ชื่อ: m.name, อีเมล: m.email, ปิดได้เดือนนี้: m.won, จำนวนที่ปิดได้: m.wonCount, เป้าเดือนนี้: m.target, เดือนก่อน: m.wonLastMonth,
    มูลค่าที่เปิดอยู่: m.openValue, ดีลที่เปิดอยู่: m.openCount, เลยวันปิด: m.overdue, 'กิจกรรม 7 วัน': m.weekActivities, 'อัตราปิดได้ (%)': m.winRate ?? '',
  })), `nova-crm-team-${toISODate(new Date())}`);

  return (
    <div className="space-y-4">
      <PageHeader
        title="ทีมขาย"
        className="mb-0"
        rightContent={(
          <div className="flex flex-wrap gap-2">
            <select aria-label="เรียงตาม" value={sort} onChange={(e) => setSort(e.target.value)} className="field h-9 w-auto pr-8 text-[13px]">
              {Object.entries(SORTS).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!members.length}><Download size={15} /> CSV</Button>
            <Link to="/settings?section=users" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink hover:bg-sunken"><Settings size={15} /> จัดการผู้ใช้</Link>
          </div>
        )}
      />

      {isLoading && <Loader2 className="mx-auto my-20 animate-spin text-ink-3" size={22} />}
      {isError && (
        <div className="card p-8 text-center text-sm">
          <p className="text-bad">โหลดข้อมูลทีมไม่ได้</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>ลองใหม่</Button>
        </div>
      )}

      {!isLoading && !isError && (
        <>
          <section className="hero flex flex-wrap items-center gap-x-10 gap-y-5 p-5">
            <div className="flex items-center gap-5">
              {team.percent !== null && <ProgressRing percent={team.percent} size={88} stroke={9} />}
              <div>
                <p className="text-[13px] text-white/70">ทั้งทีมปิดได้เดือนนี้</p>
                <p className="number-display mt-0.5 text-4xl">{formatCurrency(team.won)}</p>
                <p className="mt-1 text-[13px] text-white/75">
                  {team.wonCount} ดีล{team.wonLastMonth > 0 && <> · {change >= 0 ? 'มากกว่า' : 'น้อยกว่า'}เดือนก่อนทั้งเดือน {formatCurrency(Math.abs(change))}</>}
                </p>
              </div>
            </div>
            <dl className="flex flex-wrap gap-x-10 gap-y-4">
              {[
                ['เป้ารวม', team.target > 0 ? formatCurrency(team.target) : 'ยังไม่มีใครตั้ง', team.target > 0 && team.withoutTarget > 0 ? `อีก ${team.withoutTarget} คนยังไม่ตั้ง` : ''],
                ['ดีลที่เปิดอยู่', formatCurrency(team.openValue), `${team.openCount} ดีล`],
                ['เลยวันปิด', `${team.overdue} ดีล`, team.overdue ? 'ควรเลื่อนวันหรือปิด' : 'ไม่มีดีลค้าง'],
              ].map(([label, value, note]) => (
                <div key={label}>
                  <dt className="text-[13px] text-white/70">{label}</dt>
                  <dd className="mt-0.5 text-xl font-semibold tabular-nums">{value}</dd>
                  {note && <p className="text-xs text-white/65">{note}</p>}
                </div>
              ))}
            </dl>
          </section>

          <section className="card overflow-hidden">
            <ul className="divide-y divide-line">
              {shown.map((m) => <MemberRow key={m.id} member={m} max={max} onOpen={() => setOpen(m)} />)}
            </ul>
            {members.length < 2 && (
              <p className="border-t border-line px-5 py-6 text-center text-sm text-ink-3">
                ยังมีแค่คุณคนเดียว <Link to="/settings?section=users" className="font-medium text-brand hover:underline">เพิ่มผู้ใช้</Link> แล้วผลงานแต่ละคนจะขึ้นที่นี่
              </p>
            )}
          </section>
        </>
      )}
      {open && <MemberPanel member={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
