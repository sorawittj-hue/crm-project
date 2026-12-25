import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AuthShell from '../components/layout/AuthShell';
import { Button } from '../components/ui/Button';
import Field from '../components/ui/Field';
import PasswordField from '../components/ui/PasswordField';
import { emailLinkFailed, useAuth } from '../hooks/useAuth';
import { startLocalTrial } from '../lib/localDb';
import { authErrorMessage } from '../utils/authError';
import { MIN_PASSWORD, passwordProblem } from '../utils/password';

const MODES = {
  login: { title: 'เข้าสู่ระบบ', action: 'เข้าสู่ระบบ', failed: 'เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง' },
  register: { title: 'สมัครสมาชิก', action: 'สมัครสมาชิก', failed: 'สมัครสมาชิกไม่สำเร็จ ลองใหม่อีกครั้ง' },
  forgot: { title: 'ลืมรหัสผ่าน', action: 'ส่งลิงก์ตั้งรหัสใหม่', failed: 'ส่งลิงก์ไม่สำเร็จ ลองใหม่อีกครั้ง' },
};

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { signIn, signUp, sendResetLink, isAuthenticated } = useAuth();
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState(MODES[params.get('mode')] ? params.get('mode') : 'login');
  const [form, setForm] = useState({ email: '', password: '', repeated: '', fullName: '' });
  const [problem, setProblem] = useState(emailLinkFailed ? 'ลิงก์ในอีเมลหมดอายุหรือถูกใช้ไปแล้ว เข้าสู่ระบบ หรือขอลิงก์ใหม่' : '');
  const [notice, setNotice] = useState('');

  // Back to the page they were on their way to
  const from = location.state?.from;
  const next = from ? `${from.pathname}${from.search || ''}` : '/command';
  if (isAuthenticated && !busy) return <Navigate to={next} replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const switchMode = (to) => {
    setMode(to);
    setProblem('');
    setNotice('');
  };

  const actions = {
    login: async () => {
      const { error } = await signIn(form.email, form.password);
      if (!error) navigate(next, { replace: true });
      return error;
    },
    register: async () => {
      const { data, error } = await signUp(form.email, form.password, form.fullName);
      if (error) return error;
      if (data.session) navigate('/command', { replace: true });
      else {
        setMode('login');
        setForm((f) => ({ ...f, password: '', repeated: '' }));
        setNotice('สมัครเรียบร้อย เปิดลิงก์ยืนยันในอีเมลที่ส่งไป แล้วเข้าสู่ระบบ');
      }
      return null;
    },
    forgot: async () => {
      const { error } = await sendResetLink(form.email);
      if (!error) setNotice(`ถ้า ${form.email.trim()} มีบัญชีอยู่ จะได้รับลิงก์ตั้งรหัสใหม่ในไม่กี่นาที ดูในโฟลเดอร์จดหมายขยะด้วย ถ้าไม่ได้รับ ให้ผู้ดูแลของคุณตั้งรหัสใหม่ให้`);
      return error;
    },
  };

  const submit = async (e) => {
    e.preventDefault();
    setNotice('');
    const wrong = mode === 'register' ? passwordProblem(form.password, form.repeated) : '';
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    const error = await actions[mode]();
    setBusy(false);
    if (error) setProblem(authErrorMessage(error, MODES[mode].failed));
  };

  const tryIt = () => {
    try {
      startLocalTrial();
      navigate('/command');
    } catch (error) {
      console.error('Local trial could not start', error);
      setProblem('เปิดโหมดทดลองไม่ได้ เบราว์เซอร์นี้ไม่ยอมให้เก็บข้อมูล');
    }
  };

  const link = 'font-medium text-brand hover:underline';
  const isLogin = mode === 'login';

  return (
    <AuthShell
      title={MODES[mode].title}
      subtitle={mode === 'forgot'
        ? 'ใส่อีเมลที่ใช้สมัคร ระบบจะส่งลิงก์สำหรับตั้งรหัสใหม่ให้'
        : <>{isLogin ? 'ยังไม่มีบัญชี?' : 'มีบัญชีอยู่แล้ว?'} <button type="button" disabled={busy} onClick={() => switchMode(isLogin ? 'register' : 'login')} className={link}>{isLogin ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}</button></>}
    >
      <form onSubmit={submit} className="mt-7 space-y-4">
        {problem && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2.5 text-[13px] text-bad">{problem}</p>}
        {notice && <p role="status" className="rounded-lg bg-good-soft px-3 py-2.5 text-[13px] text-good">{notice}</p>}

        {mode === 'register' && <Field label="ชื่อ-นามสกุล" autoComplete="name" value={form.fullName} onChange={set('fullName')} disabled={busy} />}
        <Field label="อีเมล" type="email" autoComplete={mode === 'register' ? 'email' : 'username'} placeholder="name@company.com" required value={form.email} onChange={set('email')} disabled={busy} />
        {mode !== 'forgot' && (
          <PasswordField
            label="รหัสผ่าน"
            hint={mode === 'register' ? `อย่างน้อย ${MIN_PASSWORD} ตัวอักษร` : undefined}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            value={form.password} onChange={set('password')} disabled={busy}
          />
        )}
        {mode === 'register' && <PasswordField label="พิมพ์รหัสผ่านอีกครั้ง" autoComplete="new-password" value={form.repeated} onChange={set('repeated')} disabled={busy} />}
        {isLogin && <p className="!mt-2 text-right text-[13px]"><button type="button" onClick={() => switchMode('forgot')} className={link}>ลืมรหัสผ่าน?</button></p>}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" size={18} /> : MODES[mode].action}
        </Button>
      </form>

      {mode === 'forgot' ? (
        <p className="mt-6 text-center text-sm"><button type="button" onClick={() => switchMode('login')} className={link}>กลับไปเข้าสู่ระบบ</button></p>
      ) : (
        <div className="mt-6 border-t border-line pt-6">
          <Button variant="outline" size="lg" className="w-full" onClick={tryIt} disabled={busy}>ลองใช้ก่อนโดยไม่ต้องสมัคร</Button>
          <p className="mt-2 text-center text-xs text-ink-3">ใช้ข้อมูลตัวอย่าง เก็บไว้ในเบราว์เซอร์นี้เท่านั้น</p>
        </div>
      )}
    </AuthShell>
  );
}
