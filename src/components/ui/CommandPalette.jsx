import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command } from 'cmdk';
import { Building2, Moon, Plus, Search, Sun } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from './Dialog';
import { useNavItems } from '../layout/navItems';
import { useAppStore } from '../../store/useAppStore';
import { formatCurrency } from '../../lib/formatters';
import { STAGE_LABELS } from '../../lib/constants';

const itemClass =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-sm text-ink data-[selected=true]:bg-brand-soft';
const groupClass =
  '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-ink-3';

const search = (rows, query, fields, limit) => {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return rows.filter((row) => fields.some((f) => String(row[f] || '').toLowerCase().includes(q))).slice(0, limit);
};

/** Search and jump: every deal, every customer, every page. */
export default function CommandPalette({ isOpen, onClose, deals = [], customers = [] }) {
  const navigate = useNavigate();
  const navItems = useNavItems();
  const { setPendingOpenDeal, openQuickAdd, theme, toggleTheme } = useAppStore();
  const [query, setQuery] = useState('');

  const foundDeals = useMemo(() => search(deals, query, ['title', 'company', 'contact'], 8), [deals, query]);
  const foundCustomers = useMemo(() => search(customers, query, ['name', 'company', 'email', 'phone'], 5), [customers, query]);
  const q = query.trim().toLowerCase();
  const pages = navItems.filter((p) => p.label.includes(q));

  const close = () => {
    setQuery('');
    onClose();
  };
  const run = (action) => () => {
    close();
    action();
  };

  const themeLabel = theme === 'dark' ? 'ใช้ธีมสว่าง' : 'ใช้ธีมมืด';
  const showCreate = !q || 'สร้างดีลใหม่'.includes(q);
  const showTheme = !q || themeLabel.includes(q) || 'ธีม'.includes(q);

  return (
    <Dialog open={isOpen} onOpenChange={(v) => !v && close()} placement="top">
      <DialogContent showCloseButton={false} className="max-w-xl p-0">
        <DialogTitle className="sr-only">ค้นหา</DialogTitle>
        <Command shouldFilter={false} loop>
          <div className="flex items-center gap-3 border-b border-line px-4">
            <Search size={18} className="shrink-0 text-ink-3" />
            <Command.Input
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder="ค้นหาดีล ลูกค้า หรือหน้าที่ต้องการ"
              className="h-14 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-3"
            />
          </div>
          <Command.List className="max-h-[min(420px,60dvh)] overflow-y-auto p-2">
            <Command.Empty className="px-3 py-10 text-center text-sm text-ink-3">ไม่พบ “{query}”</Command.Empty>

            {foundDeals.length > 0 && (
              <Command.Group heading="ดีล" className={groupClass}>
                {foundDeals.map((deal) => (
                  <Command.Item
                    key={deal.id}
                    value={`deal-${deal.id}`}
                    onSelect={run(() => {
                      setPendingOpenDeal(deal);
                      navigate('/pipeline');
                    })}
                    className={itemClass}
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `rgb(var(--c-stage-${deal.stage}))` }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{deal.title || deal.company}</span>
                      <span className="block truncate text-xs text-ink-3">{[deal.company, STAGE_LABELS[deal.stage]].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span className="tabular-nums text-ink-2">{formatCurrency(deal.value)}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {foundCustomers.length > 0 && (
              <Command.Group heading="ลูกค้า" className={groupClass}>
                {foundCustomers.map((c) => (
                  <Command.Item
                    key={c.id}
                    value={`customer-${c.id}`}
                    onSelect={run(() => navigate(`/customers?q=${encodeURIComponent(c.name || c.company || '')}`))}
                    className={itemClass}
                  >
                    <Building2 size={16} className="shrink-0 text-ink-3" />
                    <span className="min-w-0 flex-1 truncate">
                      {c.name}
                      {c.company && c.company !== c.name && <span className="text-ink-3"> · {c.company}</span>}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {(showCreate || showTheme || pages.length > 0) && (
              <Command.Group heading={q ? 'ไปที่' : 'ทางลัด'} className={groupClass}>
                {showCreate && (
                  <Command.Item value="create" onSelect={run(openQuickAdd)} className={itemClass}>
                    <Plus size={16} className="text-ink-3" /> <span className="flex-1">สร้างดีลใหม่</span>
                    <kbd className="rounded bg-sunken px-1.5 font-mono text-xs text-ink-3">C</kbd>
                  </Command.Item>
                )}
                {pages.map(({ to, icon: Icon, label }) => (
                  <Command.Item key={to} value={to} onSelect={run(() => navigate(to))} className={itemClass}>
                    <Icon size={16} className="text-ink-3" /> {label}
                  </Command.Item>
                ))}
                {showTheme && (
                  <Command.Item value="theme" onSelect={run(toggleTheme)} className={itemClass}>
                    {theme === 'dark' ? <Sun size={16} className="text-ink-3" /> : <Moon size={16} className="text-ink-3" />} {themeLabel}
                  </Command.Item>
                )}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
