import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, X } from 'lucide-react';
import { companyInitials } from '../../lib/companyMark';
import { cn } from '../../lib/utils';
import { formatCurrency } from '../../lib/formatters';
import Logo from './Logo';
import { useNavGroups } from './navItems';

function TargetMeter({ target, won, onOpen }) {
  const hasTarget = Number(target) > 0;
  const percent = hasTarget ? Math.round((won / target) * 100) : 0;
  return (
    <button type="button" onClick={onOpen} className="block w-full rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/10">
      <span className="flex items-baseline justify-between text-xs text-white/60">
        เป้าเดือนนี้
        <span className="text-[13px] font-semibold tabular-nums text-white">{hasTarget ? `${percent}%` : 'ยังไม่ตั้ง'}</span>
      </span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/20">
        <span
          className={cn('block h-full rounded-full', percent >= 100 ? 'bg-good-fill' : 'bg-panel-accent')}
          style={{ width: `${Math.min(100, percent)}%` }}
        />
      </span>
      {hasTarget && (
        <span className="mt-1.5 block text-xs tabular-nums text-white/60">
          {formatCurrency(won)} จาก {formatCurrency(target)}
        </span>
      )}
    </button>
  );
}

export default function Sidebar({ user, displayName, planLabel, target, won, badges = {}, onNavigate, onClose, onSignOut }) {
  const navigate = useNavigate();
  const groups = useNavGroups();
  const go = (to) => {
    navigate(to);
    onNavigate?.();
  };

  return (
    <div className="flex h-full flex-col rail text-white">
      <div className="flex h-14 shrink-0 items-center gap-2.5 px-4">
        <Logo />
        <span className="text-[15px] font-semibold">Nova CRM</span>
        {planLabel && <span className="rounded bg-white/15 px-1.5 text-[11px] font-medium">{planLabel}</span>}
        {onClose && (
          <button type="button" onClick={onClose} aria-label="ปิดเมนู" className="icon-btn ml-auto text-white/70 hover:bg-white/10 hover:text-white">
            <X size={18} />
          </button>
        )}
      </div>

      <nav aria-label="เมนูหลัก" className="flex-1 overflow-y-auto px-2.5 pb-4 pt-2">
        {groups.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="mb-1 px-3 text-xs text-white/60">{group.label}</p>
            {group.items.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors lg:h-9',
                    isActive ? 'bg-white/[0.16] font-semibold text-white' : 'text-white/75 hover:bg-white/10 hover:text-white',
                  )
                }
              >
                <Icon size={18} strokeWidth={1.8} className="shrink-0" />
                <span className="flex-1 truncate">{label}</span>
                {badges[to] > 0 && (
                  <span className="text-xs font-medium tabular-nums text-white/60">{badges[to] > 999 ? '999+' : badges[to]}</span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/15 p-2.5">
        <TargetMeter target={target} won={won} onOpen={() => go('/sales')} />
        <div className="mt-1 flex items-center gap-1">
          <button
            type="button"
            onClick={() => go('/settings')}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-white/10"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-[13px] font-semibold">
              {companyInitials(displayName)}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13px] font-medium text-white">{displayName}</span>
              <span className="block truncate text-xs text-white/60">{user?.email || 'โหมดทดลองใช้'}</span>
            </span>
          </button>
          <button type="button" onClick={onSignOut} aria-label="ออกจากระบบ" title="ออกจากระบบ" className="icon-btn text-white/70 hover:bg-white/10 hover:text-white">
            <LogOut size={16} />
          </button>
        </div>
        <p className="px-3 pt-2 text-[11px] text-white/60">Dev by Sorawit Thunthakij</p>
      </div>
    </div>
  );
}
