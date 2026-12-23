import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { authErrorMessage } from '../utils/authError';
import { startLocalTrial } from '../lib/localDb';
import { Button } from '../components/ui/Button';
import Logo from '../components/layout/Logo';

const STAGES = [
  ['ลูกค้าใหม่', '#7DB7C0', '34%'],
  ['นัดเจอ', '#A5D3DA', '52%'],
  ['เสนอราคา', '#CBE9ED', '71%'],
  ['ปิดได้', '#FFFFFF', '100%'],
];

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-ink">{label}</span>
      {children}
    </label>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { signIn, signUp } = useAuth();
  const [loading, setLoading] = useState(false);

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isLogin = mode === 'login';

  const switchMode = (next) => {
    setMode(next);
    setFormError('');
    setSuccessMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    if (!email.trim()) return setFormError('กรุณากรอกอีเมล');
    if (!password) return setFormError('กรุณากรอกรหัสผ่าน');

    if (isLogin) {
      setLoading(true);
      const { error } = await signIn(email, password);
      setLoading(false);
      if (error) return setFormError(authErrorMessage(error, 'เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง'));
      return navigate('/command');
    }

    if (password.length < 6) return setFormError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
    if (password !== confirmPassword) return setFormError('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
    setLoading(true);
    const { data, error } = await signUp(email, password, fullName);
    setLoading(false);
    if (error) return setFormError(authErrorMessage(error, 'สมัครสมาชิกไม่สำเร็จ ลองใหม่อีกครั้ง'));
    if (data?.session) return navigate('/command');
    setSuccessMsg('สมัครเรียบร้อย กรุณายืนยันตัวตนจากอีเมลที่ส่งไป แล้วเข้าสู่ระบบ');
    setMode('login');
    setPassword('');
    setConfirmPassword('');
  };

  const handleGuestLogin = () => {
    try {
      startLocalTrial();
      navigate('/command');
    } catch (error) {
      console.error('Local trial could not start', error);
      setFormError('เปิดโหมดทดลองไม่ได้: ' + error.message);
    }
  };

  return (
    <main className="grid min-h-dvh bg-surface lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between bg-panel p-12 text-white lg:flex">
        <p className="flex items-center gap-3 text-[15px] font-semibold">
          <Logo size={32} /> Nova CRM
        </p>
        <div className="max-w-md">
          <h1 className="text-[40px] font-semibold leading-[1.35]">เปิดมาแล้วรู้ทันทีว่าวันนี้ต้องตามใคร</h1>
          <p className="mt-3 text-[15px] text-white/70">ดีล ลูกค้า นัดหมาย และยอดขายของคุณ เรียงตามสิ่งที่ควรทำก่อน</p>
          <ol className="mt-10 space-y-3" aria-hidden="true">
            {STAGES.map(([name, color, width]) => (
              <li key={name} className="grid grid-cols-[88px_1fr] items-center gap-4 text-[13px] text-white/70">
                {name}
                <span className="h-2 rounded-full" style={{ width, backgroundColor: color }} />
              </li>
            ))}
          </ol>
        </div>
        <p className="text-xs text-white/60">
          <Link to="/privacy" className="hover:text-white">ความเป็นส่วนตัว</Link>
          <span className="mx-2">·</span>
          <Link to="/terms" className="hover:text-white">ข้อกำหนดการใช้งาน</Link>
        </p>
      </aside>

      <section className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[380px]">
          <p className="mb-8 flex items-center gap-2.5 text-[15px] font-semibold text-ink lg:hidden">
            <Logo size={32} /> Nova CRM
          </p>
          <h2 className="text-2xl font-semibold text-ink">{isLogin ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}</h2>
          <p className="mt-1 text-sm text-ink-3">
            {isLogin ? 'ยังไม่มีบัญชี?' : 'มีบัญชีอยู่แล้ว?'}{' '}
            <button type="button" disabled={loading} onClick={() => switchMode(isLogin ? 'register' : 'login')} className="font-medium text-brand hover:underline">
              {isLogin ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}
            </button>
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            {formError && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2.5 text-[13px] text-bad">{formError}</p>}
            {successMsg && <p role="status" className="rounded-lg bg-good-soft px-3 py-2.5 text-[13px] text-good">{successMsg}</p>}

            {!isLogin && (
              <Field label="ชื่อ-นามสกุล">
                <input className="field h-11" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} disabled={loading} />
              </Field>
            )}
            <Field label="อีเมล">
              <input className="field h-11" type="email" autoComplete={isLogin ? 'username' : 'email'} placeholder="name@company.com" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={loading} />
            </Field>
            <div className="relative">
              <Field label="รหัสผ่าน">
                <input
                  className="field h-11 pr-11"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  placeholder={isLogin ? '' : 'อย่างน้อย 6 ตัวอักษร'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
              </Field>
              <button type="button" className="icon-btn absolute bottom-1 right-1" aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} onClick={() => setShowPassword((v) => !v)}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {!isLogin && (
              <Field label="ยืนยันรหัสผ่าน">
                <input className="field h-11" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} disabled={loading} />
              </Field>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="animate-spin" size={18} /> : isLogin ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}
            </Button>
          </form>

          <div className="mt-6 border-t border-line pt-6">
            <Button variant="outline" size="lg" className="w-full" onClick={handleGuestLogin} disabled={loading}>
              ลองใช้ก่อนโดยไม่ต้องสมัคร
            </Button>
            <p className="mt-2 text-center text-xs text-ink-3">ใช้ข้อมูลตัวอย่าง เก็บไว้ในเบราว์เซอร์นี้เท่านั้น</p>
          </div>
          {isLogin && <p className="mt-6 text-center text-xs text-ink-3">ลืมรหัสผ่าน ติดต่อผู้ดูแลระบบของคุณ</p>}
        </div>
      </section>
    </main>
  );
}
