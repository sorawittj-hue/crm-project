import { useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { ChevronDown, Loader2, Search, UserPlus } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useAllProfiles, useCreateProfile, useDeleteProfile, useUpdateProfileRole, useUpdateProfileSubscription } from '../../hooks/useUserProfiles';
import { formatThaiDate } from '../../lib/formatters';
import { cn } from '../../lib/utils';
import { accountStatus, extendTrial } from '../../utils/accountStatus';
import ConfirmDialog from '../ui/ConfirmDialog';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';
import { useToast } from '../ui/Toast';
import Field from '../ui/Field';
import Tag from '../ui/Tag';
import { Section } from './parts';

const FILTERS = [['all', 'ทั้งหมด'], ['pro', 'ใช้งานเต็ม'], ['trial', 'ทดลองใช้'], ['expired', 'หมดช่วงทดลอง'], ['suspended', 'ระงับ']];

function lastSeen(date) {
  if (!date) return 'ยังไม่เคยเข้าใช้';
  const days = Math.floor((Date.now() - new Date(date)) / 86400000);
  if (days <= 0) return 'เข้าใช้วันนี้';
  return days === 1 ? 'เข้าใช้เมื่อวาน' : days < 30 ? `เข้าใช้ ${days} วันก่อน` : `เข้าใช้ล่าสุด ${formatThaiDate(date)}`;
}

function AddUserDialog({ onClose }) {
  const create = useCreateProfile();
  const { error } = useToast();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', planType: 'trial', trialDays: 30 });
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      // A separate client, so signing the new person up does not sign the admin out
      const client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'nova-add-user' },
      });
      const { data, error: failed } = await client.auth.signUp({ email: form.email.trim(), password: form.password, options: { data: { full_name: form.fullName.trim() } } });
      if (failed) throw failed;
      // Supabase answers with an empty identity list when the email is already registered
      if (!data?.user?.id || data.user.identities?.length === 0) throw new Error('registered');
      await create.mutateAsync({
        id: data.user.id,
        email: form.email.trim(),
        fullName: form.fullName.trim(),
        role: 'member',
        planType: form.planType,
        trialEndsAt: form.planType === 'trial' ? new Date(Date.now() + (Number(form.trialDays) || 3) * 86400000).toISOString() : null,
      });
      onClose();
    } catch (err) {
      error(/registered/i.test(err.message) ? 'อีเมลนี้มีบัญชีอยู่แล้ว' : 'เพิ่มผู้ใช้ไม่สำเร็จ ตรวจอีเมลและรหัสผ่านแล้วลองใหม่');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} className="max-w-md">
      <DialogContent className="p-5 md:p-6">
        <DialogTitle>เพิ่มผู้ใช้</DialogTitle>
        <DialogDescription className="mt-1">แจ้งอีเมลและรหัสผ่านนี้ให้เจ้าตัวใช้เข้าระบบ</DialogDescription>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <Field label="ชื่อ" required autoFocus value={form.fullName} onChange={set('fullName')} />
          <Field label="อีเมล" type="email" required value={form.email} onChange={set('email')} />
          <Field label="รหัสผ่านเริ่มต้น" type="text" autoComplete="new-password" required minLength={6} hint="อย่างน้อย 6 ตัวอักษร" value={form.password} onChange={set('password')} />
          <div className="grid grid-cols-2 gap-3">
            <Field as="select" label="สิทธิ์ใช้งาน" value={form.planType} onChange={set('planType')}>
              <option value="trial">ทดลองใช้</option>
              <option value="pro">ใช้งานเต็ม</option>
            </Field>
            {form.planType === 'trial' && <Field label="จำนวนวัน" type="number" min="1" value={form.trialDays} onChange={set('trialDays')} />}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button type="submit" disabled={busy}>{busy && <Loader2 size={15} className="animate-spin" />} เพิ่มผู้ใช้</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Who uses the app, and what each person may do. Admins only. */
export function UsersSection() {
  const { user } = useAuth();
  const { data: profiles = [], isLoading, isError } = useAllProfiles();
  const updateRole = useUpdateProfileRole();
  const updatePlan = useUpdateProfileSubscription();
  const remove = useDeleteProfile();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [asking, setAsking] = useState(null); // { profile, kind }

  const rows = profiles.map((profile) => ({ profile, status: accountStatus(profile) }));
  const query = search.trim().toLowerCase();
  const shown = rows.filter(({ profile, status }) => (filter === 'all' || status.id === filter) && [profile.full_name, profile.email].some((t) => (t || '').toLowerCase().includes(query)));
  const count = (id) => (id === 'all' ? rows.length : rows.filter((r) => r.status.id === id).length);

  const setPlan = (profile, planType, trialEndsAt = null) => updatePlan.mutate({ id: profile.id, planType, trialEndsAt });
  const QUESTIONS = {
    admin: { title: 'ให้สิทธิ์ผู้ดูแล?', description: 'คนนี้จะเห็นข้อมูลของทุกคน และจัดการผู้ใช้ได้', confirmLabel: 'ให้สิทธิ์ผู้ดูแล', variant: 'warning', run: (p) => updateRole.mutateAsync({ id: p.id, role: 'admin' }) },
    suspend: { title: 'ระงับบัญชีนี้?', description: 'คนนี้จะใช้งานไม่ได้จนกว่าจะเปิดใหม่ ข้อมูลยังอยู่ครบ', confirmLabel: 'ระงับบัญชี', run: (p) => updatePlan.mutateAsync({ id: p.id, planType: 'suspended', trialEndsAt: null }) },
    remove: { title: 'ลบออกจากรายชื่อ?', description: 'ลบโปรไฟล์และสิทธิ์ แต่ถ้าเจ้าตัวเข้าสู่ระบบอีกจะได้โปรไฟล์ทดลองใช้ใหม่ ถ้าต้องการกันไม่ให้เข้า ให้ใช้ระงับแทน', confirmLabel: 'ลบออก', run: (p) => remove.mutateAsync(p.id) },
  };
  const question = asking && QUESTIONS[asking.kind];

  return (
    <Section title="ผู้ใช้งาน" note={`${profiles.length} คน แต่ละคนเห็นเฉพาะข้อมูลของตัวเอง ผู้ดูแลเห็นทั้งหมด`} action={<Button size="sm" onClick={() => setAdding(true)}><UserPlus size={15} /> เพิ่มผู้ใช้</Button>}>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <input aria-label="ค้นหาผู้ใช้" placeholder="ค้นหาชื่อหรืออีเมล" value={search} onChange={(e) => setSearch(e.target.value)} className="field h-9 pl-9" />
        </div>
        <select aria-label="กรองตามสถานะ" value={filter} onChange={(e) => setFilter(e.target.value)} className="field h-9 w-auto">
          {FILTERS.map(([id, label]) => <option key={id} value={id}>{label} ({count(id)})</option>)}
        </select>
      </div>

      {isLoading && <Loader2 className="mx-auto my-6 animate-spin text-ink-3" size={20} />}
      {isError && <p className="py-6 text-center text-sm text-bad">โหลดรายชื่อไม่ได้ ลองรีเฟรชหน้าอีกครั้ง</p>}
      {!isLoading && !isError && !shown.length && <p className="py-6 text-center text-sm text-ink-3">{profiles.length ? 'ไม่มีผู้ใช้ที่ตรงกับตัวกรอง' : 'ยังไม่มีผู้ใช้'}</p>}

      <ul className="divide-y divide-line border-y border-line empty:hidden">
        {shown.map(({ profile, status }) => {
          const self = profile.id === user?.id;
          const open = openId === profile.id;
          const name = profile.full_name || profile.email;
          return (
            <li key={profile.id}>
              <button type="button" disabled={self} aria-expanded={self ? undefined : open} onClick={() => setOpenId(open ? null : profile.id)} className="flex w-full items-center gap-3 py-3 text-left">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sunken text-sm font-semibold text-ink-2">{(name || '?').charAt(0).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{name}{self && <span className="font-normal text-ink-3"> (คุณ)</span>}</span>
                  <span className="block truncate text-[13px] text-ink-3">{profile.email} · {lastSeen(profile.last_seen_at)}</span>
                </span>
                <Tag tone={status.tone}>{status.label}</Tag>
                <ChevronDown size={16} className={cn('shrink-0 text-ink-3 transition-transform', open && 'rotate-180', self && 'invisible')} />
              </button>
              {open && (
                <div className="mb-3 space-y-4 rounded-xl bg-sunken p-4 text-sm">
                  <p className="text-[13px] text-ink-3">สมัครเมื่อ {formatThaiDate(profile.created_at)}{status.endsAt && ` · ช่วงทดลองถึง ${formatThaiDate(status.endsAt)}`}</p>
                  {profile.role !== 'admin' && (
                    <div className="flex flex-wrap items-end gap-2">
                      {status.id !== 'pro' && <Button size="sm" onClick={() => setPlan(profile, 'pro')}>เปิดใช้งานเต็ม</Button>}
                      {[7, 30].map((days) => <Button key={days} variant="outline" size="sm" onClick={() => setPlan(profile, 'trial', extendTrial(profile, days))}>ทดลองเพิ่ม {days} วัน</Button>)}
                      <label className="text-[13px] text-ink-2">หรือถึงวันที่{' '}
                        <input type="date" className="field ml-1 h-9 w-auto" onChange={(e) => e.target.value && setPlan(profile, 'trial', new Date(`${e.target.value}T23:59:59`).toISOString())} />
                      </label>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                    {profile.role === 'admin'
                      ? <Button variant="outline" size="sm" onClick={() => updateRole.mutate({ id: profile.id, role: 'member' })}>เปลี่ยนเป็นสมาชิก</Button>
                      : <Button variant="outline" size="sm" onClick={() => setAsking({ profile, kind: 'admin' })}>ให้เป็นผู้ดูแล</Button>}
                    {status.id === 'suspended'
                      ? <Button variant="outline" size="sm" onClick={() => setPlan(profile, 'trial', extendTrial(profile, 7))}>เปิดบัญชีอีกครั้ง (7 วัน)</Button>
                      : <Button variant="ghost" size="sm" className="text-bad" onClick={() => setAsking({ profile, kind: 'suspend' })}>ระงับ</Button>}
                    <Button variant="ghost" size="sm" className="text-bad" onClick={() => setAsking({ profile, kind: 'remove' })}>ลบออก</Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {adding && <AddUserDialog onClose={() => setAdding(false)} />}
      <ConfirmDialog
        open={Boolean(asking)}
        onOpenChange={(next) => !next && setAsking(null)}
        title={question?.title}
        description={question ? `${asking.profile.full_name || asking.profile.email}: ${question.description}` : ''}
        confirmLabel={question?.confirmLabel}
        variant={question?.variant}
        onConfirm={() => question.run(asking.profile)}
      />
    </Section>
  );
}
