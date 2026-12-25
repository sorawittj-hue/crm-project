import * as Menu from '@radix-ui/react-dropdown-menu';
import { useNavigate } from 'react-router-dom';
import { LogOut, Settings } from 'lucide-react';
import { companyInitials } from '../../lib/companyMark';

const ITEM = 'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-ink outline-none data-[highlighted]:bg-sunken';

export default function AccountMenu({ user, displayName, planLabel, onSignOut }) {
  const navigate = useNavigate();
  return (
    <Menu.Root>
      <Menu.Trigger aria-label={`บัญชีของ ${displayName}`} className="ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-panel text-[13px] font-semibold text-white dark:ring-1 dark:ring-line-strong">
        {companyInitials(displayName)}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={8} className="z-50 w-64 rounded-xl border border-line bg-surface p-1.5 shadow-pop">
          <div className="border-b border-line px-3 pb-2.5 pt-1.5">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <span className="truncate">{displayName}</span>
              {planLabel && <span className="shrink-0 rounded bg-sunken px-1.5 text-[11px] font-medium text-ink-2">{planLabel}</span>}
            </p>
            <p className="truncate text-xs text-ink-3">{user?.email || 'โหมดทดลองใช้'}</p>
          </div>
          <Menu.Item className={`${ITEM} mt-1.5`} onSelect={() => navigate('/settings')}><Settings size={16} className="text-ink-3" /> ตั้งค่า</Menu.Item>
          <Menu.Item className={ITEM} onSelect={onSignOut}><LogOut size={16} className="text-ink-3" /> ออกจากระบบ</Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
