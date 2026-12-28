import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { useSubscription } from '../../hooks/useSubscription';
import { useAppStore } from '../../store/useAppStore';
import { Button } from '../ui/Button';
import { cn } from '../../lib/utils';

const HOUR = 3_600_000;

function timeLeft(ms) {
  if (ms <= 0) return 'หมดเวลา';
  const days = Math.floor(ms / (24 * HOUR));
  const hours = Math.floor((ms % (24 * HOUR)) / HOUR);
  const minutes = Math.floor((ms % HOUR) / 60_000);
  if (days > 0) return `${days} วัน ${hours} ชม.`;
  return hours > 0 ? `${hours} ชม. ${minutes} นาที` : `${minutes} นาที`;
}

/** Plan status: guest sandbox, running trial, or expired trial. */
export function TrialBanner() {
  const { isTrialActive, isExpired, trialDaysLeft, trialMsLeft, isGuestAccount } = useSubscription();
  const { openPaywall } = useAppStore();
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem('nova_banner_dismissed') === '1');
  const [msLeft, setMsLeft] = useState(trialMsLeft);

  useEffect(() => {
    setMsLeft(trialMsLeft);
    if (!isGuestAccount || !isTrialActive) return undefined;
    const timer = setInterval(() => setMsLeft((v) => Math.max(0, v - 60_000)), 60_000);
    return () => clearInterval(timer);
  }, [isGuestAccount, isTrialActive, trialMsLeft]);

  if (dismissed && !isExpired) return null;
  if (!isTrialActive && !isExpired && !isGuestAccount) return null;

  const text = isExpired
    ? 'หมดช่วงทดลองใช้แล้ว ดูข้อมูลเดิมได้ แต่เพิ่มหรือแก้ไขไม่ได้จนกว่าจะอัปเกรด'
    : isGuestAccount
      ? <>โหมดทดลอง เหลือ {timeLeft(msLeft)}<span className="max-sm:hidden"> ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น สมัครเพื่อเก็บถาวร</span></>
      : `ทดลองใช้ฟรี เหลืออีก ${trialDaysLeft} วัน`;

  return (
    <div
      role="status"
      className={cn(
        'mb-6 flex items-center gap-3 rounded-xl px-4 py-2 text-[13px]',
        isExpired ? 'bg-bad-soft text-bad' : 'bg-sunken text-ink-2',
      )}
    >
      <p className="min-w-0 flex-1">{text}</p>
      <Button size="xs" variant={isExpired ? 'default' : 'link'} onClick={() => openPaywall(isExpired ? 'trial_ended' : isGuestAccount ? 'guest_upgrade' : 'default')}>
        {isGuestAccount ? 'สมัครสมาชิก' : 'อัปเกรด'}
      </Button>
      {!isExpired && (
        <button
          type="button"
          aria-label="ซ่อนข้อความนี้"
          onClick={() => {
            sessionStorage.setItem('nova_banner_dismissed', '1');
            setDismissed(true);
          }}
          className="icon-btn -my-1 -mr-2"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

/** First-run checklist. Disappears once every step has data. */
export function SetupBanner({ target, customers, deals, activities }) {
  const navigate = useNavigate();
  const steps = [
    { label: 'ตั้งเป้าเดือนนี้', done: Number(target) > 0, to: '/settings?section=targets' },
    { label: 'เพิ่มลูกค้ารายแรก', done: customers.length > 0, to: '/customers' },
    { label: 'สร้างดีลแรก', done: deals.length > 0, to: '/pipeline' },
    { label: 'บันทึกการติดตามครั้งแรก', done: activities.length > 0, to: '/pipeline' },
  ];
  const next = steps.find((s) => !s.done);
  if (!next) return null;

  return (
    <div className="card mb-6 flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-[13px]">
      <p className="font-medium text-ink max-sm:flex-1">เริ่มต้นใช้งาน {steps.filter((s) => s.done).length} จาก {steps.length}</p>
      <ul className="flex flex-1 flex-wrap gap-x-4 gap-y-1 max-sm:order-last max-sm:basis-full">
        {steps.map((s) => (
          <li key={s.label} className={cn('inline-flex items-center gap-1.5', s.done ? 'text-ink-3' : 'text-ink')}>
            <span className={cn('flex h-4 w-4 items-center justify-center rounded-full', s.done ? 'bg-brand text-on-brand' : 'ring-1 ring-inset ring-line-strong')}>
              {s.done && <Check size={11} strokeWidth={3} />}
            </span>
            {s.label}
          </li>
        ))}
      </ul>
      <Button size="xs" onClick={() => navigate(next.to)}>{next.label}</Button>
    </div>
  );
}
