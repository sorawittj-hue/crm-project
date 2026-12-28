import { useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useAddTeamMember, useDeleteTeamMember, useTeam, useUpdateTeamMember } from '../../hooks/useTeam';
import { companyInitials } from '../../lib/companyMark';
import { formatFullCurrency } from '../../lib/formatters';
import ConfirmDialog from '../ui/ConfirmDialog';
import { Button } from '../ui/Button';
import Field from '../ui/Field';
import MoneyInput from '../ui/MoneyInput';
import { Section } from './parts';

function MemberForm({ member, saving, onSave, onCancel }) {
  const [form, setForm] = useState({ name: member?.name || '', role: member?.role || '', goal: member?.goal || '' });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave({ ...form, name: form.name.trim(), goal: Number(form.goal) || 0 }); }} className="space-y-3 rounded-xl bg-sunken p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="ชื่อ" required autoFocus value={form.name} onChange={set('name')} />
        <Field label="ตำแหน่ง" value={form.role} onChange={set('role')} />
        <Field label="เป้าต่อเดือน (บาท)" as={MoneyInput} value={form.goal} onChange={set('goal')} />
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>ยกเลิก</Button>
        <Button type="submit" size="sm" disabled={saving}>{saving && <Loader2 size={14} className="animate-spin" />} บันทึก</Button>
      </div>
    </form>
  );
}

export function TeamSection() {
  const { data: team = [] } = useTeam();
  const add = useAddTeamMember();
  const update = useUpdateTeamMember();
  const remove = useDeleteTeamMember();
  const { guard } = useAccessGuard();
  const [editing, setEditing] = useState(null); // 'new' or a member id
  const [deleting, setDeleting] = useState(null);

  const save = (form) => {
    const done = { onSuccess: () => setEditing(null) };
    if (editing === 'new') add.mutate({ color: 'bg-brand', ...form }, done);
    else update.mutate({ id: editing, ...form }, done);
  };

  return (
    <Section
      title="ทีมงาน"
      note="รายชื่อสำหรับมอบหมายดีลและตั้งเป้ารายคน ไม่ใช่บัญชีเข้าใช้งาน"
      action={<Button size="sm" onClick={() => guard(() => setEditing('new'))}><Plus size={15} /> เพิ่มคน</Button>}
    >
      {editing === 'new' && <div className="mb-4"><MemberForm saving={add.isPending} onSave={save} onCancel={() => setEditing(null)} /></div>}
      {team.length > 0 ? (
        <ul className="divide-y divide-line border-y border-line">
          {team.map((m) => (
            <li key={m.id} className="py-2.5">
              {editing === m.id ? (
                <MemberForm member={m} saving={update.isPending} onSave={save} onCancel={() => setEditing(null)} />
              ) : (
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sunken text-sm font-semibold text-ink-2">{companyInitials(m.name)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{m.name}</p>
                    <p className="truncate text-[13px] text-ink-3">{m.role || 'ไม่ได้ระบุตำแหน่ง'}</p>
                  </div>
                  <p className="text-right text-sm tabular-nums text-ink-2">{Number(m.goal) > 0 ? formatFullCurrency(m.goal) : 'ไม่มีเป้า'}</p>
                  <button type="button" className="icon-btn" aria-label={`แก้ไข ${m.name}`} onClick={() => guard(() => setEditing(m.id))}><Pencil size={15} /></button>
                  <button type="button" className="icon-btn hover:text-bad" aria-label={`ลบ ${m.name}`} onClick={() => guard(() => setDeleting(m))}><Trash2 size={15} /></button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        editing !== 'new' && <p className="py-6 text-center text-sm text-ink-3">ยังไม่มีรายชื่อ เพิ่มคนแรกเพื่อมอบหมายดีลและดูผลงานรายคน</p>
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`ลบ ${deleting?.name || ''} ออกจากทีม?`}
        description="ดีลที่มอบหมายไว้จะยังอยู่ แต่จะไม่ขึ้นเป็นผลงานของคนนี้อีก"
        confirmLabel="ลบออกจากทีม"
        onConfirm={() => remove.mutateAsync(deleting.id)}
      />
    </Section>
  );
}
