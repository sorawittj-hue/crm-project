import { NavLink } from 'react-router-dom';
import { cn } from '../../lib/utils';
import Logo from './Logo';
import { useNavItems } from './navItems';

/** Desktop menu: a narrow dark strip that leaves the width to the work. */
export default function Rail() {
  const items = useNavItems();
  return (
    <div className="flex h-full flex-col items-center rail text-white">
      <NavLink to="/command" aria-label="Nova CRM ไปหน้าวันนี้" className="flex h-14 w-full shrink-0 items-center justify-center focus-visible:outline-white">
        <Logo size={30} />
      </NavLink>
      <nav aria-label="เมนูหลัก" className="no-scrollbar flex w-full flex-1 flex-col gap-1 overflow-y-auto px-2 py-2">
        {items.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] leading-snug transition-colors focus-visible:outline-white',
                isActive ? 'bg-white/[0.16] font-semibold text-white' : 'text-white/70 hover:bg-white/10 hover:text-white',
              )
            }
          >
            <Icon size={20} strokeWidth={1.8} />
            {label}
          </NavLink>
        ))}
      </nav>
      <p className="shrink-0 px-1 pb-3 text-center text-[10px] leading-snug text-white/60">Dev by Sorawit Thunthakij</p>
    </div>
  );
}
