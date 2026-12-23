import { useMemo, useState } from 'react';
import { ChevronDown, RotateCw } from 'lucide-react';
import { useAuditLogs } from '../../hooks/useAuditLogs';
import { useAllProfiles } from '../../hooks/useUserProfiles';
import { formatThaiDateTime } from '../../lib/formatters';
import { cn } from '../../lib/utils';
import Tag from '../ui/Tag';
import { Section } from './parts';

const ACTIONS = { INSERT: ['เพิ่ม', 'good'], UPDATE: ['แก้ไข', 'brand'], DELETE: ['ลบ', 'bad'] };
const TABLES = { deals: 'ดีล', customers: 'ลูกค้า', activities: 'กิจกรรม', user_profiles: 'ผู้ใช้', team_members: 'ทีม', monthly_sales: 'ยอดขาย', app_settings: 'ตั้งค่า', email_templates: 'แม่แบบอีเมล' };
const FIELDS = {
  title: 'ชื่อ', name: 'ชื่อ', full_name: 'ชื่อ', company: 'บริษัท', value: 'มูลค่า', stage: 'ขั้นตอน', probability: 'โอกาสปิด', expected_close_date: 'วันปิดที่ตั้งไว้',
  actual_close_date: 'วันปิดจริง', next_step: 'ขั้นตอนถัดไป', notes: 'บันทึก', role: 'สิทธิ์', plan_type: 'แผนใช้งาน', trial_ends_at: 'ทดลองถึง', assigned_to: 'ผู้ดูแล',
  phone: 'โทรศัพท์', email: 'อีเมล', status: 'สถานะ', is_completed: 'เสร็จแล้ว', due_date: 'กำหนด', personal_target: 'เป้าส่วนตัว', monthly_target: 'เป้าทีม', goal: 'เป้า',
};
const NOISE = new Set(['id', 'owner_id', 'user_id', 'created_at', 'updated_at', 'last_seen_at', 'last_activity']);

const show = (value) => (value === null || value === undefined || value === '' ? 'ว่าง' : typeof value === 'object' ? JSON.stringify(value) : String(value));
const recordName = (log) => { const row = log.new_data || log.old_data || {}; return row.title || row.company || row.full_name || row.name || row.email || ''; };

/** Changed fields only; for added or deleted rows, everything that had a value. */
function changes(log) {
  const before = log.old_data || {};
  const after = log.new_data || {};
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((key) => !NOISE.has(key) && JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null))
    .map((key) => ({ key, before: before[key], after: after[key] }));
}

export function AuditLogSection() {
  const { data: logs = [], isLoading, isError, isFetching, refetch } = useAuditLogs();
  const { data: profiles = [] } = useAllProfiles();
  const [action, setAction] = useState('');
  const [table, setTable] = useState('');
  const [person, setPerson] = useState('');
  const [openId, setOpenId] = useState(null);

  const names = useMemo(() => Object.fromEntries(profiles.map((p) => [p.id, p.full_name || p.email])), [profiles]);
  const shown = logs.filter((l) => (!action || l.action === action) && (!table || l.table_name === table) && (!person || l.changed_by === person));
  const tables = [...new Set(logs.map((l) => l.table_name))];

  return (
    <Section
      title="ประวัติการทำงาน"
      note="300 รายการล่าสุด"
      action={<button type="button" className="icon-btn" aria-label="โหลดใหม่" onClick={() => refetch()} disabled={isFetching}><RotateCw size={16} className={cn(isFetching && 'animate-spin')} /></button>}
    >
      <div className="mb-4 flex flex-wrap gap-2">
        <select aria-label="ผู้ทำ" value={person} onChange={(e) => setPerson(e.target.value)} className="field h-9 w-auto">
          <option value="">ทุกคน</option>
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.full_name || p.email}</option>)}
        </select>
        <select aria-label="ประเภทข้อมูล" value={table} onChange={(e) => setTable(e.target.value)} className="field h-9 w-auto">
          <option value="">ทุกข้อมูล</option>
          {tables.map((t) => <option key={t} value={t}>{TABLES[t] || t}</option>)}
        </select>
        <select aria-label="การกระทำ" value={action} onChange={(e) => setAction(e.target.value)} className="field h-9 w-auto">
          <option value="">ทุกการกระทำ</option>
          {Object.entries(ACTIONS).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>

      {isLoading && <p className="py-6 text-center text-sm text-ink-3">กำลังโหลด</p>}
      {isError && <p className="py-6 text-center text-sm text-bad">โหลดประวัติไม่ได้ ลองกดโหลดใหม่</p>}
      {!isLoading && !isError && !shown.length && <p className="py-6 text-center text-sm text-ink-3">ไม่มีรายการที่ตรงกับตัวกรอง</p>}

      <ul className="divide-y divide-line border-y border-line empty:hidden">
        {shown.map((log) => {
          const [label, tone] = ACTIONS[log.action] || [log.action];
          const open = openId === log.id;
          const rows = open ? changes(log) : [];
          return (
            <li key={log.id}>
              <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : log.id)} className="flex w-full items-center gap-3 py-3 text-left">
                <Tag tone={tone}>{label}</Tag>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-ink">{TABLES[log.table_name] || log.table_name} {recordName(log)}</span>
                  <span className="block truncate text-[13px] text-ink-3">{names[log.changed_by] || 'ระบบ'} · {formatThaiDateTime(log.created_at)}</span>
                </span>
                <ChevronDown size={16} className={cn('shrink-0 text-ink-3 transition-transform', open && 'rotate-180')} />
              </button>
              {open && (
                <dl className="mb-3 space-y-1.5 rounded-xl bg-sunken p-4 text-[13px]">
                  {rows.map(({ key, before, after }) => (
                    <div key={key} className="grid gap-x-3 sm:grid-cols-[150px_minmax(0,1fr)]">
                      <dt className="text-ink-3">{FIELDS[key] || key}</dt>
                      <dd className="break-words text-ink">
                        {log.action === 'UPDATE' ? <><span className="text-ink-3 line-through">{show(before)}</span> → {show(after)}</> : show(after ?? before)}
                      </dd>
                    </div>
                  ))}
                  {!rows.length && <p className="text-ink-3">เปลี่ยนเฉพาะเวลาที่ระบบบันทึก</p>}
                </dl>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
