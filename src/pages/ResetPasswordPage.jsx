import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AuthShell from '../components/layout/AuthShell';
import { Button } from '../components/ui/Button';
import PasswordField from '../components/ui/PasswordField';
import { useToast } from '../components/ui/Toast';
import { emailLinkFailed, useAuth } from '../hooks/useAuth';
import { authErrorMessage } from '../utils/authError';
import { MIN_PASSWORD, passwordProblem } from '../utils/password';

/** Opened from the link in the reset email, or at first sign-in with a password an admin picked. */
export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { user, loading, recovering, needsNewPassword, setNewPassword, signOut } = useAuth();
  const { success } = useToast();
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <div className="flex min-h-dvh items-center justify-center bg-canvas" role="status" aria-label="กำลังโหลด"><Loader2 size={22} className="animate-spin text-ink-3" /></div>;
  if (user && !needsNewPassword && !busy) return <Navigate to="/settings?section=account" replace />;

  if (!user) {
    return (
      <AuthShell title="ลิงก์นี้ใช้ไม่ได้แล้ว" subtitle={emailLinkFailed ? 'ลิงก์หมดอายุหรือถูกใช้ไปแล้ว ขอลิงก์ใหม่ได้ทันที' : 'เปิดหน้านี้จากลิงก์ในอีเมล หรือขอลิงก์ใหม่'}>
        <Link to="/login?mode=forgot" className="mt-7 flex h-11 items-center justify-center rounded-lg bg-action font-medium text-white hover:bg-action-hover">ขอลิงก์ใหม่</Link>
        <Link to="/login" className="mt-4 block text-center text-sm font-medium text-brand hover:underline">กลับไปเข้าสู่ระบบ</Link>
      </AuthShell>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    const wrong = passwordProblem(password, repeated);
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    const { error } = await setNewPassword(password);
    if (error) {
      setBusy(false);
      setProblem(authErrorMessage(error, 'ตั้งรหัสผ่านไม่สำเร็จ ลองใหม่อีกครั้ง'));
      return;
    }
    success('ตั้งรหัสผ่านใหม่แล้ว');
    navigate('/command', { replace: true });
  };

  return (
    <AuthShell title="ตั้งรหัสผ่านใหม่" subtitle={recovering ? `สำหรับ ${user.email}` : 'รหัสที่ใช้อยู่เป็นรหัสชั่วคราวจากผู้ดูแล ตั้งรหัสของคุณเองก่อนเริ่มใช้งาน'}>
      <form onSubmit={submit} className="mt-7 space-y-4">
        {problem && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2.5 text-[13px] text-bad">{problem}</p>}
        <input type="email" name="username" autoComplete="username" value={user.email} readOnly hidden />
        <PasswordField label="รหัสผ่านใหม่" hint={`อย่างน้อย ${MIN_PASSWORD} ตัวอักษร`} autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} />
        <PasswordField label="พิมพ์อีกครั้ง" autoComplete="new-password" value={repeated} onChange={(e) => setRepeated(e.target.value)} disabled={busy} />
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" size={18} /> : 'บันทึกรหัสผ่าน'}</Button>
      </form>
      <button type="button" onClick={signOut} className="mt-5 block w-full text-center text-sm font-medium text-brand hover:underline">ออกจากระบบ</button>
    </AuthShell>
  );
}
