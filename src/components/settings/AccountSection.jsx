import { useState } from 'react';
import { Download, Loader2, LogOut } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useSubscription } from '../../hooks/useSubscription';
import { useMyProfile, useUpdateMyPersonalTarget } from '../../hooks/useUserProfiles';
import { exportWorkspaceData } from '../../services/apiBackup';
import { useAppStore } from '../../store/useAppStore';
import { downloadJson } from '../../utils/exportUtils';
import { toISODate } from '../../utils/workQueue';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { Row, Rows, Section } from './parts';
import Field from '../ui/Field';
import PasswordField from '../ui/PasswordField';
import { authErrorMessage } from '../../utils/authError';
import { MIN_PASSWORD, passwordProblem } from '../../utils/password';
import TargetForm from './TargetForm';

const THEMES = [['light', 'สว่าง'], ['dark', 'มืด'], ['system', 'ตามเครื่อง']];

function PasswordForm({ onDone }) {
  const { user, changePassword } = useAuth();
  const { success } = useToast();
  const [form, setForm] = useState({ current: '', next: '', repeated: '' });
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const wrong = passwordProblem(form.next, form.repeated);
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    const { error } = await changePassword(form.current, form.next);
    setBusy(false);
    if (error) return setProblem(/invalid login/i.test(error.message) ? 'รหัสผ่านปัจจุบันไม่ถูกต้อง' : authErrorMessage(error, 'เปลี่ยนรหัสผ่านไม่สำเร็จ ลองใหม่อีกครั้ง'));
    success('เปลี่ยนรหัสผ่านแล้ว');
    return onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {problem && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-[13px] text-bad">{problem}</p>}
      <input type="email" name="username" autoComplete="username" value={user.email} readOnly hidden />
      <PasswordField label="รหัสผ่านปัจจุบัน" autoComplete="current-password" autoFocus value={form.current} onChange={set('current')} />
      <div className="grid gap-3 sm:grid-cols-2">
        <PasswordField label="รหัสผ่านใหม่" hint={`อย่างน้อย ${MIN_PASSWORD} ตัวอักษร`} autoComplete="new-password" value={form.next} onChange={set('next')} />
        <PasswordField label="พิมพ์อีกครั้ง" autoComplete="new-password" value={form.repeated} onChange={set('repeated')} />
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>ยกเลิก</Button>
        <Button type="submit" disabled={busy}>{busy && <Loader2 size={15} className="animate-spin" />} เปลี่ยนรหัสผ่าน</Button>
      </div>
    </form>
  );
}

export function AccountSection() {
  const { user, signOut } = useAuth();
  const { data: profile } = useMyProfile(user?.id);
  const { isGuestAccount } = useSubscription();
  const { guard } = useAccessGuard();
  const updateTarget = useUpdateMyPersonalTarget();
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const { success, error } = useToast();
  const [name, setName] = useState(null);
  const [busy, setBusy] = useState(null);
  const [changingPassword, setChangingPassword] = useState(false);

  const currentName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'ผู้ใช้ทดลอง';

  const saveName = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy('name');
    try {
      const { supabase } = await import('../../utils/supabase');
      const { error: failed } = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
      if (failed) throw failed;
      success('เปลี่ยนชื่อแล้ว');
      setName(null);
    } catch {
      error('เปลี่ยนชื่อไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setBusy(null);
    }
  };

  const exportMine = async () => {
    setBusy('export');
    try {
      const file = await exportWorkspaceData(user.id);
      downloadJson(file, `nova-crm-my-data-${toISODate(new Date())}`);
      const { deals, customers, activities } = file.data;
      success(`ดาวน์โหลดแล้ว: ${deals.length} ดีล ${customers.length} ลูกค้า ${activities.length} กิจกรรม`);
    } catch {
      error('ดาวน์โหลดไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <Section title="บัญชี">
        <Rows>
          <li className="py-3">
            {name === null ? (
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{currentName}</p>
                  <p className="truncate text-[13px] text-ink-3">{user?.email || 'โหมดทดลอง ข้อมูลเก็บในเบราว์เซอร์นี้'}</p>
                </div>
                {!isGuestAccount && <Button variant="outline" size="sm" onClick={() => setName(currentName)}>เปลี่ยนชื่อ</Button>}
              </div>
            ) : (
              <form onSubmit={saveName} className="flex flex-wrap items-end gap-2">
                <Field label="ชื่อที่แสดง" className="min-w-[200px] flex-1" autoFocus required value={name} onChange={(e) => setName(e.target.value)} />
                <Button variant="ghost" onClick={() => setName(null)}>ยกเลิก</Button>
                <Button type="submit" disabled={busy === 'name'}>บันทึก</Button>
              </form>
            )}
          </li>
          {!isGuestAccount && (changingPassword
            ? <li className="py-4"><PasswordForm onDone={() => setChangingPassword(false)} /></li>
            : <Row label="รหัสผ่าน"><Button variant="outline" size="sm" onClick={() => setChangingPassword(true)}>เปลี่ยนรหัสผ่าน</Button></Row>)}
          <Row label="หน้าจอ">
            <div className="seg">
              {THEMES.map(([id, label]) => <button key={id} type="button" aria-pressed={theme === id} onClick={() => setTheme(id)}>{label}</button>)}
            </div>
          </Row>
          <Row label="ออกจากระบบ" note="เฉพาะเครื่องนี้"><Button variant="outline" size="sm" onClick={signOut}><LogOut size={15} /> ออก</Button></Row>
        </Rows>
      </Section>

      <Section title="เป้าส่วนตัว" note="เห็นเฉพาะคุณ แยกจากเป้าทีม">
        <TargetForm label="เป้าต่อเดือน" value={Number(profile?.personal_target) || 0} onSave={async (target) => guard(() => updateTarget.mutateAsync({ userId: user.id, target }))} />
      </Section>

      <Section title="ข้อมูลของคุณ">
        <Rows>
          <Row label="ดาวน์โหลดข้อมูลทั้งหมด" note="ดีล ลูกค้า และกิจกรรมของคุณ เป็นไฟล์ JSON">
            <Button variant="outline" size="sm" onClick={exportMine} disabled={!user?.id || busy === 'export'}>
              {busy === 'export' ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} ดาวน์โหลด
            </Button>
          </Row>
          {!isGuestAccount && <li className="py-3 text-[13px] text-ink-2">ถ้าต้องการลบบัญชี ให้แจ้งผู้ดูแลระบบ ควรดาวน์โหลดข้อมูลเก็บไว้ก่อน</li>}
        </Rows>
      </Section>
    </div>
  );
}
