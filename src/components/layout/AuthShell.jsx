import { Link } from 'react-router-dom';
import Logo from './Logo';

const STAGES = [
  ['ลูกค้าใหม่', '#3CC3E0', '34%'],
  ['นัดเจอ', '#9A90F5', '52%'],
  ['เสนอราคา', '#E07FCB', '71%'],
  ['ปิดได้', '#5FD08F', '100%'],
];

/** The page around the sign-in forms: what the app does on the left, the form on the right. */
export default function AuthShell({ title, subtitle, children }) {
  return (
    <main className="grid min-h-dvh bg-surface lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between hero !rounded-none p-12 lg:flex">
        <p className="flex items-center gap-3 text-[15px] font-semibold"><Logo size={32} /> Nova CRM</p>
        <div className="max-w-md">
          <p className="text-[40px] font-semibold leading-[1.35]">เปิดมาแล้วรู้ทันทีว่าวันนี้ต้องตามใคร</p>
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
        <LegalLinks className="text-white/60 [&_a:hover]:text-white" />
      </aside>

      <section className="flex flex-col items-center justify-center px-5 py-10">
        <div className="w-full max-w-[380px]">
          <p className="mb-8 flex items-center gap-2.5 text-[15px] font-semibold text-ink lg:hidden"><Logo size={32} /> Nova CRM</p>
          <h1 className="text-2xl font-semibold text-ink">{title}</h1>
          {subtitle && <div className="mt-1 text-sm text-ink-3">{subtitle}</div>}
          {children}
          <LegalLinks className="mt-8 text-center text-ink-3 lg:hidden" />
        </div>
      </section>
    </main>
  );
}

function LegalLinks({ className }) {
  return (
    <p className={`text-xs ${className}`}>
      <Link to="/privacy">ความเป็นส่วนตัว</Link>
      <span className="mx-2">·</span>
      <Link to="/terms">ข้อกำหนดการใช้งาน</Link>
    </p>
  );
}
