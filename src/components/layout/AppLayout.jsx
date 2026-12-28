import { Suspense, useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Lock, Menu, Moon, Plus, Search, Sun } from 'lucide-react';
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
import { usePageChange } from '../../hooks/usePageChange';
import { usePreferencesSync } from '../../hooks/usePreferences';
import { useSalesSheetSync, useSheetMonth } from '../../hooks/useSalesSheet';
import { useSheetMatching } from '../../hooks/useSheetCheck';
import { cn, parseYearMonth } from '../../lib/utils';
import { matchShortcut } from '../../lib/shortcuts';
import PageTransition from '../ui/PageTransition';
import CommandPalette from '../ui/CommandPalette';
import PaywallModal from '../ui/PaywallModal';
import WelcomeModal from '../ui/WelcomeModal';
import { Button } from '../ui/Button';
import { PageSkeleton } from '../ui/Skeleton';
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

const SHAPES = { '/command': 'today', '/pipeline': 'board', '/sales': 'sales', '/analytics': 'report', '/settings': 'settings', '/tools': 'settings' };

const tabClass = ({ isActive }) =>
  cn('flex min-h-12 flex-col items-center justify-center gap-0.5 text-xs', isActive ? 'font-medium text-ink' : 'text-ink-3');

const TabIcon = ({ icon: Icon, active }) => (
  <span className={cn('grid h-7 w-12 place-items-center rounded-full transition-colors', active && 'bg-brand-soft')}><Icon size={20} strokeWidth={1.8} /></span>
);

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const navItems = useNavItems();
  const reduceMotion = useReducedMotion();
  const main = usePageChange(navItems.find((item) => item.to === location.pathname)?.label);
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
  useSheetMatching();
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
    loading: !dealsLoaded || !(isGuestAccount || sheetLoaded),
    planLabel: isGuestAccount ? 'ทดลอง' : isPro ? 'Pro' : null,
  };
  const dataLoaded = dealsLoaded && customersLoaded && activitiesLoaded;

  return (
    <div className="app-shell flex h-dvh overflow-hidden">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">
        ข้ามไปยังเนื้อหา
      </a>

      <aside className="no-print hidden w-[76px] shrink-0 lg:block min-[1440px]:hidden"><Rail /></aside>
      <aside className="no-print hidden w-[216px] shrink-0 min-[1440px]:block"><Sidebar {...sidebar} /></aside>

      <AnimatePresence>
        {isSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button
              type="button"
              aria-label="ปิดเมนู"
              className="absolute inset-0 bg-black/30"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={closeSidebar}
            />
            <motion.aside
              className="absolute inset-y-0 left-0 w-72 shadow-pop"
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
        <header className="no-print z-30 shrink-0 bg-canvas">
          <div className="mx-auto flex h-14 max-w-[1560px] items-center gap-1 px-4 md:px-8 lg:h-16">
            <button type="button" onClick={() => navigate('/command')} aria-label="ไปหน้าวันนี้" className="-ml-2 mr-0.5 grid h-11 w-11 shrink-0 place-items-center lg:hidden">
              <Logo />
            </button>
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-haspopup="dialog"
              className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-sunken px-3.5 text-left text-[13px] text-ink-3 transition-colors hover:text-ink lg:h-9 lg:max-w-[340px]"
            >
              <Search size={16} className="shrink-0" />
              <span className="flex-1 truncate">ค้นหาดีล ลูกค้า</span>
              <kbd className="hidden font-sans text-xs md:inline">Ctrl K</kbd>
            </button>
            <div className="ml-auto flex items-center gap-1 pl-1">
              <button
                type="button"
                onClick={openQuickAdd}
                aria-label="สร้างดีล"
                title="สร้างดีลใหม่ (กด C)"
                className="icon-btn mr-1 hidden bg-brand-soft text-brand-ink hover:bg-brand hover:text-on-brand lg:inline-flex"
              >
                <Plus size={18} />
              </button>
              <button type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'ใช้ธีมสว่าง' : 'ใช้ธีมมืด'} className="icon-btn">
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <NotificationMenu notifications={notifications} deals={deals} userId={userId} />
              <span className="max-lg:hidden"><AccountMenu user={user} displayName={displayName} planLabel={sidebar.planLabel} onSignOut={signOut} /></span>
            </div>
          </div>
        </header>

        <main id="main" ref={main} tabIndex={-1} className="flex-1 overflow-y-auto bg-canvas outline-none">
          <div className="mx-auto min-h-full max-w-[1560px] px-4 pb-12 pt-2 md:px-8 md:pt-3">
            <TrialBanner />
            {location.pathname !== '/sales' && <SheetPermissionBanner />}
            {!isGuestAccount && dataLoaded && (
              <SetupBanner target={target} customers={customers} deals={deals} activities={activities} />
            )}
            <Suspense fallback={<PageSkeleton shape={SHAPES[location.pathname]} />}>
              <PageTransition key={location.pathname}>
                {/* One broken page must not take the menu down with it */}
                <ErrorBoundary inline><Outlet /></ErrorBoundary>
              </PageTransition>
            </Suspense>
          </div>
        </main>

        <nav
          aria-label="เมนูหลักมือถือ"
          className="no-print grid shrink-0 grid-cols-5 items-center border-t border-line bg-canvas lg:hidden"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {navItems.slice(0, 2).map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} className={tabClass}>{({ isActive }) => <><TabIcon icon={Icon} active={isActive} />{label}</>}</NavLink>
          ))}
          <button
            type="button"
            onClick={openQuickAdd}
            aria-label="สร้างดีลใหม่"
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-brand text-on-brand"
          >
            <Plus size={22} />
          </button>
          {navItems.slice(2, 3).map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} className={tabClass}>{({ isActive }) => <><TabIcon icon={Icon} active={isActive} />{label}</>}</NavLink>
          ))}
          <button type="button" onClick={toggleSidebar} aria-expanded={isSidebarOpen} className={tabClass({ isActive: false })}>
            <TabIcon icon={Menu} />เมนู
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
