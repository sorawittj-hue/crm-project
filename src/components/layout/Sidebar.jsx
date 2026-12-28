import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, X } from 'lucide-react';
import { companyInitials } from '../../lib/companyMark';
import { cn } from '../../lib/utils';
import { formatCurrency } from '../../lib/formatters';
import PaceLine from '../ui/PaceLine';
import Logo from './Logo';
import { useNavGroups } from './navItems';

function TargetMeter({ target, won, loading, onOpen }) {
  const hasTarget = Number(target) > 0;
  const percent = hasTarget ? Math.round((won / target) * 100) : 0;
  return (
    <button type="button" onClick={onOpen} className="block w-full rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-ink/[0.04]">
      <span className="flex items-baseline justify-between text-xs text-ink-3">
        เป้าเดือนนี้
        <span className="text-[13px] font-medium tabular-nums text-ink">{loading ? '' : hasTarget ? `${percent}%` : 'ยังไม่ตั้ง'}</span>
      </span>
      <PaceLine percent={loading ? 0 : percent} className="mt-2 h-1" />
      {(hasTarget || loading) && (
        <span className="mt-2 block text-xs tabular-nums text-ink-3">
          {loading ? 'กำลังโหลด' : `${formatCurrency(won)} จาก ${formatCurrency(target)}`}
        </span>
      )}
    </button>
  );
}

/** The full menu: always open on wide screens, a drawer on phones (`onClose`), where it also holds the account. */
export default function Sidebar({ user, displayName, planLabel, target, won, loading, badges = {}, onNavigate, onClose, onSignOut }) {
  const navigate = useNavigate();
  const groups = useNavGroups();
  const go = (to) => {
    navigate(to);
    onNavigate?.();
  };

  return (
    <div className="flex h-full flex-col border-r border-line bg-side">
      <div className="flex h-16 shrink-0 items-center gap-2.5 px-5">
        <Logo size={26} />
        <span className="text-[15px] font-semibold text-ink">Nova CRM</span>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="ปิดเมนู" className="icon-btn -mr-2 ml-auto">
            <X size={18} />
          </button>
        )}
      </div>

      <nav aria-label="เมนูหลัก" className="flex-1 space-y-6 overflow-y-auto px-3 pb-4 pt-2">
        {groups.map((group) => (
          <div key={group.label} role="group" aria-label={group.label} className="space-y-0.5">
            {group.items.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors lg:h-9',
                    isActive ? 'bg-brand-soft font-medium text-ink' : 'text-ink-2 hover:bg-ink/[0.04] hover:text-ink [&>svg]:text-ink-3',
                  )
                }
              >
                <Icon size={17} strokeWidth={1.7} className="shrink-0" />
                <span className="flex-1 truncate">{label}</span>
                {badges[to] > 0 && (
                  <span className="text-xs tabular-nums text-ink-3">{badges[to] > 999 ? '999+' : badges[to]}</span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="shrink-0 px-3 pb-4">
        <TargetMeter target={target} won={won} loading={loading} onOpen={() => go('/sales')} />
        {onClose && (
          <div className="mt-1 flex items-center gap-1 border-t border-line pt-2">
            <button
              type="button"
              onClick={() => go('/settings')}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-ink/[0.04]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-medium text-brand-ink">
                {companyInitials(displayName)}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                  <span className="truncate">{displayName}</span>
                  {planLabel && <span className="shrink-0 rounded bg-sunken px-1.5 text-[11px] text-ink-2">{planLabel}</span>}
                </span>
                <span className="block truncate text-xs text-ink-3">{user?.email || 'โหมดทดลองใช้'}</span>
              </span>
            </button>
            <button type="button" onClick={onSignOut} aria-label="ออกจากระบบ" title="ออกจากระบบ" className="icon-btn">
              <LogOut size={16} />
            </button>
          </div>
        )}
        <p className="px-3 pt-2 text-xs text-ink-3">Dev by Sorawit Thunthakij</p>
      </div>
    </div>
  );
}
