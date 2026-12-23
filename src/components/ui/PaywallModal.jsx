import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useSubscription } from '../../hooks/useSubscription';
import { ownTrialData } from '../../lib/migration';
import { useAppStore } from '../../store/useAppStore';
import { authErrorMessage } from '../../utils/authError';
import { Button } from './Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './Dialog';
import Field from './Field';
import { useToast } from './Toast';

function Points({ items }) {
  return (
    <ul className="mt-4 space-y-2">
      {items.map((text) => <li key={text} className="flex gap-2.5 text-sm text-ink-2"><Check size={16} className="mt-0.5 shrink-0 text-good" /> {text}</li>)}
    </ul>
  );
}

/** For people trying the app without an account. */
function SignUpForm({ onClose }) {
  const { signUp } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null); // 'ready' | 'confirm'
  const [own] = useState(() => { const d = ownTrialData(); return d.customers.length + d.deals.length + d.activities.length; });
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { data, error: failed } = await signUp(form.email.trim(), form.password, form.name.trim());
    setBusy(false);
    if (failed) return setError(authErrorMessage(failed, 'สมัครไม่สำเร็จ ลองใหม่อีกครั้ง'));
    // Supabase answers with an empty identity list when the email is already registered
    if (data?.user?.identities?.length === 0) return setError('อีเมลนี้มีบัญชีอยู่แล้ว เข้าสู่ระบบได้เลย');
    queryClient.invalidateQueries();
    return setDone(data?.session ? 'ready' : 'confirm');
  };

  if (done) {
    return (
      <>
        <DialogTitle>{done === 'ready' ? 'บัญชีพร้อมใช้แล้ว' : 'ยืนยันอีเมลของคุณ'}</DialogTitle>
        <DialogDescription className="mt-2 text-ink-2">
          {done === 'ready'
            ? `ข้อมูลของคุณเก็บอยู่ในบัญชีแล้ว เปิดจากเครื่องไหนก็ได้`
            : `เปิดลิงก์ที่ส่งไปที่ ${form.email} แล้วกลับมาเข้าสู่ระบบในแท็บนี้${own ? ' ข้อมูลที่คุณเพิ่มไว้จะย้ายตามไปให้' : ''}`}
        </DialogDescription>
        <Button className="mt-6 w-full" onClick={() => { onClose(); if (done === 'confirm') navigate('/login'); }}>{done === 'ready' ? 'เริ่มใช้งาน' : 'ไปหน้าเข้าสู่ระบบ'}</Button>
      </>
    );
  }

  return (
    <>
      <DialogTitle>สมัครเพื่อเก็บข้อมูลของคุณ</DialogTitle>
      <DialogDescription className="mt-1">ตอนนี้ข้อมูลอยู่ในเบราว์เซอร์นี้เท่านั้น</DialogDescription>
      <Points items={[
        'ใช้งานฟรี 3 วัน ไม่ต้องใส่บัตร',
        'ข้อมูลเป็นของคุณคนเดียว เปิดได้ทุกเครื่อง',
        own ? `ย้ายรายการที่คุณเพิ่มเอง ${own} รายการไปให้ ข้อมูลตัวอย่างไม่ย้าย` : 'เริ่มจากบัญชีว่าง ข้อมูลตัวอย่างไม่ตามไป',
      ]} />
      <form onSubmit={submit} className="mt-5 space-y-4">
        <Field label="ชื่อ" required autoComplete="name" {...bind('name')} />
        <Field label="อีเมล" type="email" required autoComplete="email" {...bind('email')} />
        <Field label="รหัสผ่าน" type="password" required minLength={6} autoComplete="new-password" hint="อย่างน้อย 6 ตัวอักษร" {...bind('password')} />
        {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />} สมัครสมาชิก</Button>
        <p className="text-center text-[13px] text-ink-3">
          มีบัญชีแล้ว? <button type="button" className="font-medium text-brand hover:underline" onClick={() => { onClose(); navigate('/login'); }}>เข้าสู่ระบบ</button>
        </p>
      </form>
    </>
  );
}

/** For signed-in people whose trial ended, or who asked for a paid feature. An admin turns the plan on. */
function UpgradeInfo({ ended, onClose }) {
  const { user } = useAuth();
  const { success, error } = useToast();
  const message = `แจ้งโอนค่าใช้งาน Nova CRM 299 บาท\nบัญชี: ${user?.email || ''}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      success('คัดลอกข้อความแล้ว ส่งให้ผู้ดูแลพร้อมสลิป');
    } catch {
      error('เบราว์เซอร์ไม่อนุญาตให้คัดลอก');
    }
  };

  return (
    <>
      <DialogTitle>{ended ? 'ช่วงทดลองใช้สิ้นสุดแล้ว' : 'ฟีเจอร์นี้อยู่ในแพ็กเกจ Pro'}</DialogTitle>
      <DialogDescription className="mt-1">{ended ? 'ข้อมูลเดิมยังอยู่ครบและเปิดดูได้ แต่เพิ่มหรือแก้ไขไม่ได้จนกว่าจะเปิด Pro' : 'ส่วนอื่นของแอปยังใช้ได้ตามปกติ'}</DialogDescription>
      <div className="mt-5 grid gap-5 sm:grid-cols-[1fr_180px]">
        <div>
          <p><span className="number-display text-3xl text-ink">฿299</span> <span className="text-sm text-ink-3">ต่อเดือน</span></p>
          <Points items={['เพิ่มและแก้ไขดีล ลูกค้า กิจกรรมได้ไม่จำกัด', 'AI วิเคราะห์ดีลและร่างข้อความตามลูกค้า', 'สำรองข้อมูลและส่งออกไฟล์']} />
        </div>
        <figure className="rounded-xl border border-line bg-white p-3 text-center">
          <img src="/promptpay_qr.png" alt="คิวอาร์พร้อมเพย์สำหรับโอน 299 บาท" className="mx-auto aspect-square w-full max-w-[160px] object-contain" />
          <figcaption className="mt-1 text-xs text-neutral-600">พร้อมเพย์</figcaption>
        </figure>
      </div>
      <p className="mt-5 text-sm leading-relaxed text-ink-2">โอนแล้วส่งสลิปพร้อมอีเมลของบัญชีให้ผู้ดูแลระบบ ผู้ดูแลจะตรวจและเปิด Pro ให้</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>ปิด</Button>
        <Button onClick={copy}><Copy size={15} /> คัดลอกข้อความแจ้งโอน</Button>
      </div>
    </>
  );
}

export default function PaywallModal() {
  const { isPaywallOpen, closePaywall, paywallReason } = useAppStore();
  const { user } = useAuth();
  const { isExpired } = useSubscription();
  // Chosen when the dialog opens: signing up turns the visitor into a user while it is still showing
  const [mode, setMode] = useState(null);
  const next = user ? 'upgrade' : 'signup';
  if (isPaywallOpen && !mode) setMode(next);
  if (!isPaywallOpen && mode) setMode(null);

  return (
    <Dialog open={isPaywallOpen} onOpenChange={(open) => !open && closePaywall()} className={mode === 'upgrade' ? 'max-w-lg' : 'max-w-md'}>
      <DialogContent className="p-5 md:p-6">
        {mode === 'signup' && <SignUpForm onClose={closePaywall} />}
        {mode === 'upgrade' && <UpgradeInfo ended={paywallReason === 'trial_ended' || isExpired} onClose={closePaywall} />}
      </DialogContent>
    </Dialog>
  );
}
