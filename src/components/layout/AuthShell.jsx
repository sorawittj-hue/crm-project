import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import Logo from './Logo';
import CompanyTile from '../ui/CompanyTile';
import PaceLine from '../ui/PaceLine';

// A small, made-up example of the first page
const QUEUE = [
  ['Siam Foods', '฿1.8M', 'นัดนำเสนอวันนี้ 10:30', 'text-brand-ink'],
  ['Northern Logistics', '฿940K', 'ครบกำหนดปิดในอีก 2 วัน', 'text-warn'],
  ['Baan Rai Hotel', '฿620K', 'เงียบไป 9 วัน', 'text-ink-3'],
];

/** The page around the sign-in forms: the form, and on wide screens a glimpse of what is behind it. */
export default function AuthShell({ title, subtitle, children }) {
  return (
    <main className="grid min-h-dvh bg-canvas lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:p-3">
      <section className="flex flex-col px-5 py-8 md:px-10">
        <p className="flex items-center gap-2.5 text-[15px] font-semibold text-ink"><Logo size={28} /> Nova CRM</p>
        <div className="mx-auto flex w-full max-w-[360px] flex-1 flex-col justify-center py-10">
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.01em] text-ink">{title}</h1>
          {subtitle && <div className="mt-1.5 text-sm text-ink-3">{subtitle}</div>}
          {children}
        </div>
        <LegalLinks />
      </section>

      <aside className="hidden flex-col items-center justify-center rounded-3xl bg-tint px-10 py-12 lg:flex">
        <div className="w-full max-w-[440px]">
          <p className="text-[34px] font-semibold leading-[1.35] tracking-[-0.01em] text-ink [text-wrap:balance]">เปิดมาแล้วรู้ทันทีว่าวันนี้ต้องตามใคร</p>
          <p className="mt-3 text-[15px] text-ink-2">ดีล ลูกค้า นัดหมาย และยอดขายของคุณ เรียงตามสิ่งที่ควรทำก่อน</p>
          <div className="mt-10 rounded-2xl bg-surface p-5 shadow-lift" aria-hidden="true">
            <p className="flex items-baseline justify-between text-[13px] text-ink-3">ปิดได้เดือนนี้ <span>เป้า ฿5M</span></p>
            <p className="number-display mt-1 text-[32px] text-ink">฿3.4M</p>
            <PaceLine percent={68} pace={55} className="mt-3" />
            <ul className="mt-5 divide-y divide-line border-t border-line">
              {QUEUE.map(([name, value, reason, tone]) => (
                <li key={name} className="flex items-center gap-3 py-3 last:pb-0">
                  <CompanyTile name={name} />
                  <span className="min-w-0 flex-1 text-[13px]">
                    <span className="block truncate text-sm font-medium text-ink">{name} <span className="font-normal text-ink-3">{value}</span></span>
                    <span className={tone}>{reason}</span>
                  </span>
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-sunken text-ink-3"><Check size={14} /></span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
    </main>
  );
}

function LegalLinks() {
  return (
    <p className="text-xs text-ink-3 [&_a:hover]:text-ink">
      <Link to="/privacy">ความเป็นส่วนตัว</Link>
      <span className="mx-2">·</span>
      <Link to="/terms">ข้อกำหนดการใช้งาน</Link>
    </p>
  );
}
