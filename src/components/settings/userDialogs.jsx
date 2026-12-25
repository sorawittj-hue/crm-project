import { useEffect, useState } from 'react';
import { Check, Copy, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useApprovedEmails, useMemberAction } from '../../hooks/useUserProfiles';
import { formatThaiDate } from '../../lib/formatters';
import {
  approveMembers, countMemberData, createMember, deleteMember, removeApprovedEmail, setMemberPassword, transferMemberData,
} from '../../services/apiUserProfiles';
import { passwordProblem, suggestPassword } from '../../utils/password';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';
import Field from '../ui/Field';

const nameOf = (profile) => profile.full_name || profile.email;

function Shell({ title, note, onClose, children }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} className="max-w-md">
      <DialogContent className="p-5 md:p-6">
        <DialogTitle className="pr-8">{title}</DialogTitle>
        {note && <DialogDescription className="mt-1">{note}</DialogDescription>}
        <div className="mt-5">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

function Footer({ onClose, busy, label, danger = false, disabled = false }) {
  return (
    <DialogFooter>
      <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
      <Button type="submit" variant={danger ? 'destructive' : 'default'} disabled={busy || disabled}>{busy && <Loader2 size={15} className="animate-spin" />} {label}</Button>
    </DialogFooter>
  );
}

/** Text to pass on to someone, with a copy button. */
function CopyBox({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false); // The text is on screen and can be selected by hand
    }
  };
  return (
    <div className="rounded-xl bg-sunken p-4">
      <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-ink">{text}</pre>
      <Button variant="outline" size="sm" className="mt-3" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}</Button>
    </div>
  );
}

const signInText = (email, password) => `เข้าใช้ Nova CRM ที่ ${window.location.origin}/login\nอีเมล: ${email}\nรหัสผ่าน: ${password}\nระบบจะให้ตั้งรหัสใหม่ของคุณเองเมื่อเข้าครั้งแรก`;

function FirstPassword({ value, onChange }) {
  return (
    <div className="flex items-end gap-2">
      <Field label="รหัสผ่านชั่วคราว" type="text" autoComplete="off" required className="flex-1" value={value} onChange={(e) => onChange(e.target.value)} />
      <Button variant="outline" aria-label="สุ่มรหัสใหม่" onClick={() => onChange(suggestPassword())}><RefreshCw size={15} /></Button>
    </div>
  );
}

export function AddUserDialog({ onClose }) {
  const action = useMemberAction();
  const [form, setForm] = useState({ fullName: '', email: '', password: suggestPassword(), planType: 'pro', trialDays: 30 });
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const email = form.email.trim();

  const submit = (e) => {
    e.preventDefault();
    const wrong = passwordProblem(form.password);
    setProblem(wrong);
    if (!wrong) action.mutate({ run: () => createMember({ ...form, email, fullName: form.fullName.trim() }), done: 'เพิ่มผู้ใช้แล้ว' }, { onSuccess: () => setDone(true) });
  };

  if (done) {
    return (
      <Shell title={`เพิ่ม ${form.fullName} แล้ว`} note="ส่งข้อความนี้ให้เจ้าตัว รหัสจะไม่แสดงอีกหลังปิดหน้านี้" onClose={onClose}>
        <CopyBox text={signInText(email, form.password)} />
        <DialogFooter><Button onClick={onClose}>เสร็จ</Button></DialogFooter>
      </Shell>
    );
  }

  return (
    <Shell title="เพิ่มผู้ใช้" note="สร้างบัญชีให้พร้อมใช้ เจ้าตัวไม่ต้องสมัครเอง" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {problem && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-[13px] text-bad">{problem}</p>}
        <Field label="ชื่อ" required autoFocus value={form.fullName} onChange={set('fullName')} />
        <Field label="อีเมล" type="email" required value={form.email} onChange={set('email')} />
        <FirstPassword value={form.password} onChange={(password) => setForm((f) => ({ ...f, password }))} />
        <div className="grid grid-cols-2 gap-3">
          <Field as="select" label="สิทธิ์ใช้งาน" value={form.planType} onChange={set('planType')}>
            <option value="pro">ใช้งานเต็ม</option>
            <option value="trial">ทดลองใช้</option>
          </Field>
          {form.planType === 'trial' && <Field label="จำนวนวัน" type="number" min="1" value={form.trialDays} onChange={set('trialDays')} />}
        </div>
        <Footer onClose={onClose} busy={action.isPending} label="เพิ่มผู้ใช้" />
      </form>
    </Shell>
  );
}

export function ApprovedEmailsDialog({ profiles, onClose }) {
  const action = useMemberAction();
  const { data: approved = [], isLoading, isError } = useApprovedEmails();
  const [text, setText] = useState('');
  const emails = [...new Set(text.toLowerCase().split(/[\s,;]+/).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))];
  const members = new Set(profiles.map((p) => p.email?.toLowerCase()));
  const waiting = approved.filter((a) => !members.has(a.email));

  const submit = (e) => {
    e.preventDefault();
    action.mutate({ run: () => approveMembers(emails), done: (count) => `อนุมัติแล้ว ${count} อีเมล` }, { onSuccess: () => setText('') });
  };

  return (
    <Shell title="อนุมัติอีเมลล่วงหน้า" note="คนที่สมัครด้วยอีเมลเหล่านี้ใช้งานเต็มได้ทันที ไม่ติดช่วงทดลอง 3 วัน คนที่สมัครไว้แล้วจะถูกเปิดสิทธิ์ให้เลย" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field as="textarea" rows={3} label="อีเมล" placeholder={'somchai@company.com\nsuda@company.com'} hint="ใส่ได้หลายอีเมล คั่นด้วยเว้นวรรคหรือขึ้นบรรทัดใหม่" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex justify-end">
          <Button type="submit" disabled={!emails.length || action.isPending}>{action.isPending && <Loader2 size={15} className="animate-spin" />} อนุมัติ{emails.length > 0 && ` ${emails.length} อีเมล`}</Button>
        </div>
      </form>

      <h3 className="mt-6 text-sm font-semibold text-ink">อนุมัติแล้ว รอสมัคร{waiting.length > 0 && ` (${waiting.length})`}</h3>
      {isLoading && <p className="mt-2 text-[13px] text-ink-3">กำลังโหลด</p>}
      {isError && <p className="mt-2 text-[13px] text-bad">โหลดรายชื่อไม่ได้ ลองเปิดหน้านี้ใหม่</p>}
      {!isLoading && !isError && !waiting.length && <p className="mt-2 text-[13px] text-ink-3">ไม่มีอีเมลที่รออยู่</p>}
      {waiting.length > 0 && (
        <>
          <ul className="mt-2 max-h-52 divide-y divide-line overflow-y-auto border-y border-line">
            {waiting.map(({ email, created_at: at }) => (
              <li key={email} className="flex items-center gap-3 py-1.5">
                <span className="min-w-0 flex-1 truncate text-sm text-ink">{email}</span>
                <span className="shrink-0 text-xs text-ink-3">{formatThaiDate(at)}</span>
                <button type="button" className="icon-btn hover:text-bad" aria-label={`ยกเลิกการอนุมัติ ${email}`} onClick={() => action.mutate({ run: () => removeApprovedEmail(email), done: 'ยกเลิกการอนุมัติแล้ว' })}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
          <p className="mb-2 mt-4 text-[13px] text-ink-2">ส่งลิงก์นี้ให้ทีมสมัคร</p>
          <CopyBox text={`สมัครใช้ Nova CRM ที่ ${window.location.origin}/login?mode=register\nใช้อีเมลที่แจ้งไว้`} />
        </>
      )}
    </Shell>
  );
}

export function PasswordDialog({ profile, onClose }) {
  const action = useMemberAction();
  const [password, setPassword] = useState(suggestPassword);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    const wrong = passwordProblem(password);
    setProblem(wrong);
    if (!wrong) action.mutate({ run: () => setMemberPassword(profile.id, password), done: 'ตั้งรหัสผ่านใหม่แล้ว' }, { onSuccess: () => setDone(true) });
  };

  return (
    <Shell
      title={`ตั้งรหัสผ่านใหม่ให้ ${nameOf(profile)}`}
      note={done ? 'ส่งข้อความนี้ให้เจ้าตัว รหัสจะไม่แสดงอีกหลังปิดหน้านี้' : 'รหัสเดิมจะใช้ไม่ได้ และเครื่องที่เข้าไว้อยู่จะต้องเข้าใหม่'}
      onClose={onClose}
    >
      {done ? (
        <>
          <CopyBox text={signInText(profile.email, password)} />
          <DialogFooter><Button onClick={onClose}>เสร็จ</Button></DialogFooter>
        </>
      ) : (
        <form onSubmit={submit}>
          {problem && <p role="alert" className="mb-3 rounded-lg bg-bad-soft px-3 py-2 text-[13px] text-bad">{problem}</p>}
          <FirstPassword value={password} onChange={setPassword} />
          <Footer onClose={onClose} busy={action.isPending} label="ตั้งรหัสผ่าน" />
        </form>
      )}
    </Shell>
  );
}

function useDataCount(id) {
  const [text, setText] = useState('กำลังนับข้อมูล');
  useEffect(() => {
    let live = true;
    countMemberData(id).then(
      ({ deals, customers }) => live && setText(`มี ${deals} ดีล และ ${customers} ลูกค้า`),
      () => live && setText('นับข้อมูลไม่ได้'),
    );
    return () => { live = false; };
  }, [id]);
  return text;
}

function PersonSelect({ people, value, onChange }) {
  return (
    <Field as="select" label="โอนให้" value={value} onChange={(e) => onChange(e.target.value)}>
      {people.map((p) => <option key={p.id} value={p.id}>{nameOf(p)}</option>)}
    </Field>
  );
}

function useReceivers(profile, profiles) {
  const { user } = useAuth();
  const people = profiles.filter((p) => p.id !== profile.id && p.plan_type !== 'suspended');
  const [to, setTo] = useState(people.some((p) => p.id === user?.id) ? user.id : people[0]?.id || '');
  return { people, to, setTo, name: nameOf(people.find((p) => p.id === to) || {}) };
}

export function TransferDialog({ profile, profiles, onClose }) {
  const action = useMemberAction();
  const { people, to, setTo, name } = useReceivers(profile, profiles);
  const count = useDataCount(profile.id);
  const submit = (e) => {
    e.preventDefault();
    action.mutate({ run: () => transferMemberData(profile.id, to), done: (moved) => `โอน ${moved} ดีลให้ ${name} แล้ว` }, { onSuccess: onClose });
  };
  return (
    <Shell title={`โอนข้อมูลของ ${nameOf(profile)}`} note={`${count} ลูกค้า ดีล และกิจกรรมทั้งหมดจะย้ายไปเป็นของคนที่เลือก`} onClose={onClose}>
      <form onSubmit={submit}>
        <PersonSelect people={people} value={to} onChange={setTo} />
        <Footer onClose={onClose} busy={action.isPending} label="โอนข้อมูล" disabled={!to} />
      </form>
    </Shell>
  );
}

export function RemoveUserDialog({ profile, profiles, onClose }) {
  const action = useMemberAction();
  const { people, to, setTo, name } = useReceivers(profile, profiles);
  const count = useDataCount(profile.id);
  const [keep, setKeep] = useState(true);
  const [typed, setTyped] = useState('');
  const confirmed = keep ? Boolean(to) : typed.trim().toLowerCase() === (profile.email || '').toLowerCase();

  const submit = (e) => {
    e.preventDefault();
    action.mutate({
      run: async () => {
        // Moving first: when that fails, nothing has been deleted
        if (keep) await transferMemberData(profile.id, to);
        await deleteMember(profile.id);
      },
      done: keep ? `ลบผู้ใช้แล้ว ข้อมูลอยู่กับ ${name}` : 'ลบผู้ใช้และข้อมูลแล้ว',
    }, { onSuccess: onClose });
  };

  return (
    <Shell title={`ลบ ${nameOf(profile)}?`} note={`${count} บัญชีนี้จะเข้าระบบไม่ได้อีก และย้อนกลับไม่ได้`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <fieldset className="space-y-2 text-sm text-ink">
          <legend className="mb-2 text-[13px] font-medium text-ink-2">ข้อมูลของคนนี้</legend>
          <label className="flex items-center gap-2.5"><input type="radio" name="data" checked={keep} onChange={() => setKeep(true)} /> โอนให้คนอื่นก่อนลบ</label>
          <label className="flex items-center gap-2.5"><input type="radio" name="data" checked={!keep} onChange={() => setKeep(false)} /> ลบทิ้งทั้งหมด</label>
        </fieldset>
        {keep
          ? <PersonSelect people={people} value={to} onChange={setTo} />
          : <Field label={`พิมพ์ ${profile.email} เพื่อยืนยัน`} autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />}
        <Footer onClose={onClose} busy={action.isPending} label={keep ? 'โอนแล้วลบผู้ใช้' : 'ลบผู้ใช้และข้อมูล'} danger disabled={!confirmed} />
      </form>
    </Shell>
  );
}
