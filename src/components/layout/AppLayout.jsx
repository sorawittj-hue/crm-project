import { Suspense, useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Loader2, Lock, Menu, Moon, Plus, Search, Sun } from 'lucide-react';
import ErrorBoundary from './ErrorBoundary';
import { DEMO_MONTHLY_TARGET } from '../../lib/localDb';
import { useAppStore } from '../../store/useAppStore';
import { useDeals } from '../../hooks/useDeals';
import { useCustomers } from '../../hooks/useCustomers';
import { useSettings } from '../../hooks/useSettings';
import { useActivities } from '../../hooks/useActivities';
import { useAuth } from '../../hooks/useAuth';
import { useMyProfile } from '../../hooks/useUserProfiles';
import { useSubscription } from '../../hooks/useSubscription';
import { useNotifications, useProactiveEngine } from '../../hooks/useNotifications';
import { useAutoBackup } from '../../hooks/useAutoBackup';
import { useLiveSync } from '../../hooks/useLiveSync';
import { usePreferencesSync } from '../../hooks/usePreferences';
import { useSalesSheetSync, useSheetMonth } from '../../hooks/useSalesSheet';
import { formatCurrency } from '../../lib/formatters';
import { cn, parseYearMonth } from '../../lib/utils';
import { matchShortcut } from '../../lib/shortcuts';
import PageTransition from '../ui/PageTransition';
import CommandPalette from '../ui/CommandPalette';
import PaywallModal from '../ui/PaywallModal';
import WelcomeModal from '../ui/WelcomeModal';
import { Button } from '../ui/Button';
import GlobalAddDealModal from '../pipeline/GlobalAddDealModal';
import AccountMenu from './AccountMenu';
import Rail from './Rail';
import Sidebar from './Sidebar';
import Logo from './Logo';
import NotificationMenu from './NotificationMenu';
import { SheetPermissionBanner } from '../sales/SheetBar';
import { SetupBanner, TrialBanner } from './AccountBanners';
import { useNavItems } from './navItems';

const EMPTY = [];

function wonThisMonth(deals) {
  const now = new Date();
  return deals.reduce((sum, d) => {
    if (d.stage !== 'won') return sum;
    const closed = parseYearMonth(d.actual_close_date || d.updated_at || d.created_at);
    const inMonth = closed && closed.month === now.getMonth() && closed.year === now.getFullYear();
    return inMonth ? sum + (Number(d.value) || 0) : sum;
  }, 0);
}

function SuspendedScreen({ onSignOut }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="card max-w-md p-8 text-center">
        <Lock size={28} className="mx-auto text-bad" />
        <h1 className="mt-4 text-xl font-semibold text-ink">บัญชีนี้ถูกระงับการใช้งาน</h1>
        <p className="mt-2 text-sm text-ink-2">ผู้ดูแลระบบปิดการเข้าใช้บัญชีนี้ไว้ ติดต่อผู้ดูแลระบบของคุณเพื่อเปิดใช้อีกครั้ง</p>
        <Button className="mt-6" onClick={onSignOut}>ออกจากระบบ</Button>
      </div>
    </main>
  );
}

function PageLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-ink-3">
      <Loader2 className="animate-spin" size={18} /> กำลังโหลด
    </div>
  );
}

const tabClass = ({ isActive }) =>
  cn('flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px]', isActive ? 'font-semibold text-brand' : 'text-ink-2');

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const navItems = useNavItems();
  const reduceMotion = useReducedMotion();
  const {
    isSidebarOpen, toggleSidebar, closeSidebar,
    monthlyTarget, setMonthlyTarget,
    openQuickAdd, theme, toggleTheme,
  } = useAppStore();
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const { user, signOut } = useAuth();
  const userId = user?.id;
  const { data: profile } = useMyProfile(userId);
  const { data: deals = EMPTY, isSuccess: dealsLoaded } = useDeals();
  const { data: customers = EMPTY, isSuccess: customersLoaded } = useCustomers();
  const { data: activities = EMPTY, isSuccess: activitiesLoaded } = useActivities();
  const { data: settings } = useSettings();
  const { data: notifications = EMPTY } = useNotifications(userId);
  const { isPro, isGuestAccount, isSuspended } = useSubscription();

  // My month: the linked sales file when it has figures, otherwise won deals and my own target
  const { mine: sheetMonth, settled: sheetLoaded } = useSheetMonth();
  const target = sheetMonth?.target || Number(profile?.personal_target) || monthlyTarget;

  useProactiveEngine({
    deals, customers, activities, monthlyTarget: target, monthlySales: sheetMonth?.amount, userId,
    ready: dealsLoaded && activitiesLoaded && (isGuestAccount || sheetLoaded),
  });
  useSalesSheetSync();
  useAutoBackup();
  useLiveSync();
  usePreferencesSync();

  useEffect(() => {
    if (settings) setMonthlyTarget(settings.monthly_target);
    else if (isGuestAccount) setMonthlyTarget(DEMO_MONTHLY_TARGET);
  }, [settings, isGuestAccount, setMonthlyTarget]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const action = matchShortcut(event);
      if (!action) return;
      // A dialog on top owns the keyboard
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      event.preventDefault();
      if (action === 'create') openQuickAdd();
      else setIsSearchOpen(true);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [openQuickAdd]);

  const wonDeals = useMemo(() => wonThisMonth(deals), [deals]);
  const won = sheetMonth?.amount ?? wonDeals;
  const badges = useMemo(
    () => ({ '/pipeline': deals.filter((d) => d.stage !== 'won' && d.stage !== 'lost').length }),
    [deals],
  );

  if (isSuspended) return <SuspendedScreen onSignOut={signOut} />;

  const displayName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'ผู้ใช้ทดลอง';
  const sidebar = {
    user, displayName, target, won, badges, onSignOut: signOut,
    planLabel: isGuestAccount ? 'ทดลอง' : isPro ? 'Pro' : null,
  };
  const dataLoaded = dealsLoaded && customersLoaded && activitiesLoaded;

  return (
    <div className="app-shell flex h-dvh overflow-hidden">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">
        ข้ามไปยังเนื้อหา
      </a>

      <aside className="no-print hidden w-[76px] shrink-0 lg:block">
        <Rail />
      </aside>

      <AnimatePresence>
        {isSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button
              type="button"
              aria-label="ปิดเมนู"
              className="absolute inset-0 bg-black/45"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={closeSidebar}
            />
            <motion.aside
              className="absolute inset-y-0 left-0 w-72 border-r border-line"
              initial={reduceMotion ? false : { x: '-100%' }}
              animate={{ x: 0 }}
              exit={reduceMotion ? undefined : { x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <Sidebar {...sidebar} onNavigate={closeSidebar} onClose={closeSidebar} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print z-30 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-surface px-3 md:px-6">
          <button type="button" onClick={() => navigate('/command')} aria-label="ไปหน้าวันนี้" className="mr-1 lg:hidden">
            <Logo />
          </button>
          <div className="hidden flex-1 xl:block">
            {/* These pages open with the same number */}
            {!['/command', '/pipeline', '/sales'].includes(location.pathname) && <button type="button" onClick={() => navigate('/sales')} className="-ml-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-ink-2 transition-colors hover:bg-sunken">
              เป้าเดือนนี้
              <span className="h-1.5 w-24 overflow-hidden rounded-full bg-line">
                <span className={cn('block h-full rounded-full', won >= target ? 'bg-good-fill' : 'bg-brand')} style={{ width: `${target > 0 ? Math.min(100, (won / target) * 100) : 0}%` }} />
              </span>
              <span className="tabular-nums">
                {target > 0
                  ? <><strong className="font-semibold text-ink">{Math.round((won / target) * 100)}%</strong> {formatCurrency(won)} จาก {formatCurrency(target)}</>
                  : 'ยังไม่ตั้ง'}
              </span>
            </button>}
          </div>
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-left text-[13px] text-ink-3 transition-colors hover:border-ink-3 hover:text-ink lg:max-w-[420px]"
          >
            <Search size={16} className="shrink-0" />
            <span className="flex-1 truncate">ค้นหาดีล ลูกค้า</span>
            <kbd className="hidden font-mono text-xs md:inline">Ctrl K</kbd>
          </button>
          <button
            type="button"
            onClick={openQuickAdd}
            aria-label="สร้างดีล"
            title="สร้างดีลใหม่ (กด C)"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action text-white transition-colors hover:bg-action-hover lg:flex"
          >
            <Plus size={20} />
          </button>
          <div className="flex items-center justify-end gap-1 lg:flex-1">
            <button type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'ใช้ธีมสว่าง' : 'ใช้ธีมมืด'} className="icon-btn">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <NotificationMenu notifications={notifications} deals={deals} userId={userId} />
            <span className="max-lg:hidden"><AccountMenu user={user} displayName={displayName} planLabel={sidebar.planLabel} onSignOut={signOut} /></span>
          </div>
        </header>

        <main id="main" className="flex-1 overflow-y-auto">
          <div className="mx-auto min-h-full max-w-[1680px] px-4 pb-8 pt-4 md:px-6 md:pt-5">
            <TrialBanner />
            {location.pathname !== '/sales' && <SheetPermissionBanner />}
            {!isGuestAccount && dataLoaded && (
              <SetupBanner target={target} customers={customers} deals={deals} activities={activities} />
            )}
            <Suspense fallback={<PageLoading />}>
              <PageTransition key={location.pathname}>
                {/* One broken page must not take the menu down with it */}
                <ErrorBoundary inline><Outlet /></ErrorBoundary>
              </PageTransition>
            </Suspense>
          </div>
        </main>

        <nav
          aria-label="เมนูหลักมือถือ"
          className="no-print grid shrink-0 grid-cols-5 items-center border-t border-line bg-surface lg:hidden"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {navItems.slice(0, 2).map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} className={tabClass}><Icon size={20} strokeWidth={1.8} />{label}</NavLink>
          ))}
          <button
            type="button"
            onClick={openQuickAdd}
            aria-label="สร้างดีลใหม่"
            className="mx-auto flex h-10 w-12 items-center justify-center rounded-xl bg-action text-white"
          >
            <Plus size={22} />
          </button>
          {navItems.slice(2, 3).map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} className={tabClass}><Icon size={20} strokeWidth={1.8} />{label}</NavLink>
          ))}
          <button type="button" onClick={toggleSidebar} aria-expanded={isSidebarOpen} className={tabClass({ isActive: false })}>
            <Menu size={20} strokeWidth={1.8} />เมนู
          </button>
        </nav>
      </div>

      <CommandPalette isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} deals={deals} customers={customers} />
      <GlobalAddDealModal />
      <PaywallModal />
      <WelcomeModal />
    </div>
  );
}
