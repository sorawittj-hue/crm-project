import { NavLink } from 'react-router-dom';
import { cn } from '../../lib/utils';
import Logo from './Logo';
import { useNavItems } from './navItems';

/** The menu on narrower desktops: icons with a small label, so the work keeps the width. */
export default function Rail() {
  const items = useNavItems();
  return (
    <div className="flex h-full flex-col items-center border-r border-line bg-side">
      <NavLink to="/command" aria-label="Nova CRM ไปหน้าวันนี้" className="flex h-16 w-full shrink-0 items-center justify-center">
        <Logo size={28} />
      </NavLink>
      <nav aria-label="เมนูหลัก" className="no-scrollbar flex w-full flex-1 flex-col gap-1 overflow-y-auto px-2 py-1">
        {items.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] leading-snug transition-colors',
                isActive ? 'bg-ink/[0.06] font-medium text-ink [&>svg]:text-brand' : 'text-ink-3 hover:bg-ink/[0.04] hover:text-ink',
              )
            }
          >
            <Icon size={19} strokeWidth={1.7} />
            {label}
          </NavLink>
        ))}
      </nav>
      <p className="shrink-0 px-1 pb-3 text-center text-[10px] leading-snug text-ink-3">Dev by Sorawit Thunthakij</p>
    </div>
  );
}
