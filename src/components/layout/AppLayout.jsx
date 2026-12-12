import { useState, useEffect, useMemo, useRef, Suspense, useCallback } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  LayoutDashboard, ListTree, Users, BarChart3,
  Menu, X, Wrench, Loader2,
  Search, Settings, Bell,
  ChevronRight, Target, TrendingUp,
  AlertCircle, Clock, CheckCircle2, CalendarClock, Briefcase,
  BarChart2, Trash2, CheckCheck, Plus, Lock,
  Timer, Sun, Moon, Zap,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useDeals } from '../../hooks/useDeals';
import { useCustomers } from '../../hooks/useCustomers';
import { useSettings } from '../../hooks/useSettings';
import { useActivities } from '../../hooks/useActivities';
import { useAuth } from '../../hooks/useAuth';
import { useMyProfile } from '../../hooks/useUserProfiles';
import { useSubscription } from '../../hooks/useSubscription';
import PageTransition from '../ui/PageTransition';
import {
  useNotifications,
  useProactiveEngine,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  useDismissNotification,
  useDismissAllNotifications,
} from '../../hooks/useNotifications';
import { useAutoBackup } from '../../hooks/useAutoBackup';
import { cn, parseYearMonth } from '../../lib/utils';
import { navContainerVariants, navItemVariants, pillNavSpring } from '../../lib/animations';
import { formatCurrency } from '../../lib/formatters';
import CommandPalette from '../ui/CommandPalette';
import PaywallModal from '../ui/PaywallModal';
import WelcomeModal from '../ui/WelcomeModal';
import GlobalAddDealModal from '../pipeline/GlobalAddDealModal';
import GlobalSearch from '../ui/GlobalSearch';

const navItems = [
  { to: '/command',   icon: LayoutDashboard, label: 'หน้าหลัก',      sub: 'Command Center' },
  { to: '/pipeline',  icon: ListTree,         label: 'ดีลทั้งหมด',   sub: 'Pipeline' },
  { to: '/customers', icon: Users,            label: 'ลูกค้า',        sub: 'Customers' },
  { to: '/sales',     icon: TrendingUp,       label: 'ยอดขาย',        sub: 'Sales Tracking' },
  { to: '/analytics', icon: BarChart3,        label: 'รายงาน',        sub: 'Analytics' },
  { to: '/tools',     icon: Wrench,           label: 'เครื่องมือ',    sub: 'Tools' },
  { to: '/settings',  icon: Settings,         label: 'ตั้งค่า',        sub: 'Settings' },
];

const PRIORITY_CONFIG = {
  critical: { dot: 'bg-rose-600',   bar: 'border-l-rose-500',   bg: 'bg-rose-50/40 dark:bg-rose-950/20' },
  high:     { dot: 'bg-orange-500', bar: 'border-l-orange-400', bg: 'bg-orange-50/20 dark:bg-orange-950/20' },
  medium:   { dot: 'bg-amber-400',  bar: 'border-l-amber-300',  bg: '' },
  low:      { dot: 'bg-slate-300 dark:bg-slate-700',  bar: 'border-l-slate-200 dark:border-l-slate-700',  bg: '' },
  info:     { dot: 'bg-blue-400',   bar: 'border-l-blue-300',   bg: '' },
};

const TYPE_SECTION = {
  deal_at_risk:        { label: 'ดีลเสี่ยงหลุด',         icon: AlertCircle,   color: 'text-rose-600 dark:text-rose-400',   bg: 'bg-rose-50/80 dark:bg-rose-950/40',   border: 'border-rose-200 dark:border-rose-900/40' },
  follow_up_overdue:   { label: 'นัดติดตาม',              icon: CalendarClock, color: 'text-amber-600 dark:text-amber-400',  bg: 'bg-amber-50/60 dark:bg-amber-950/40',  border: 'border-amber-100 dark:border-amber-900/40' },
  deal_closing_soon:   { label: 'คาดปิดเร็วๆ นี้',       icon: Briefcase,     color: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-50/70 dark:bg-amber-950/40', border: 'border-amber-200 dark:border-amber-900/40' },
  deal_closing_overdue:{ label: 'เลยกำหนดปิด',            icon: Clock,         color: 'text-rose-600 dark:text-rose-400',   bg: 'bg-rose-50/60 dark:bg-rose-950/40',   border: 'border-rose-100 dark:border-rose-900/40' },
  deal_stale:          { label: 'ดีลหยุดนิ่ง',            icon: Clock,         color: 'text-slate-500 dark:text-slate-400',  bg: 'bg-slate-50 dark:bg-slate-900/40',     border: 'border-slate-100 dark:border-slate-800' },
  monthly_goal_at_risk:{ label: 'เป้าหมายเดือนนี้',       icon: BarChart2,     color: 'text-blue-600 dark:text-blue-400',   bg: 'bg-blue-50/60 dark:bg-blue-950/40',   border: 'border-blue-100 dark:border-blue-900/40' },
};

const TYPE_ORDER = [
  'deal_at_risk',
  'deal_closing_overdue',
  'follow_up_overdue',
  'deal_closing_soon',
  'monthly_goal_at_risk',
  'deal_stale',
];

function relativeTime(isoStr) {
  const diff = Date.now() - new Date(isoStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'เมื่อกี้';
  if (mins < 60) return `${mins} นาทีที่แล้ว`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ชม.ที่แล้ว`;
  const days = Math.floor(hrs / 24);
  return `${days} วันที่แล้ว`;
}

function hasRowsWithoutOwnerColumn(rows) {
  return (rows || []).length > 0 && rows.some((row) => !Object.prototype.hasOwnProperty.call(row, 'owner_id'));
}

function SystemStatusBanner({ deals, customers, activities, effectiveTarget, navigate }) {
  const legacyDataMode = hasRowsWithoutOwnerColumn(deals) || hasRowsWithoutOwnerColumn(customers) || hasRowsWithoutOwnerColumn(activities);
  const setupItems = [
    { label: 'เป้าหมาย', done: Number(effectiveTarget || 0) > 0 },
    { label: 'ลูกค้า', done: (customers || []).length > 0 },
    { label: 'ดีล', done: (deals || []).length > 0 },
    { label: 'กิจกรรม', done: (activities || []).length > 0 },
  ];
  const completed = setupItems.filter((item) => item.done).length;
  const isSetupComplete = completed === setupItems.length;

  if (!legacyDataMode && isSetupComplete) return null;

  return (
    <motion.section
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'mb-3 rounded-xl border px-3 py-2.5 transition-colors',
        legacyDataMode
          ? 'border-amber-200 bg-amber-50/90 text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-100'
          : 'border-slate-200 bg-white/80 text-slate-900 dark:border-white/10 dark:bg-[#1A1B1F]/90 dark:text-white'
      )}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
            legacyDataMode ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300' : 'bg-[#FEF9C3] text-[#18181A] dark:bg-amber-400/20 dark:text-amber-300'
          )}>
            {legacyDataMode ? <AlertCircle size={15} /> : <Target size={15} />}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold sm:text-sm">
              {legacyDataMode ? 'ฐานข้อมูลยังอยู่โหมด Legacy' : 'ตั้งค่า flow เริ่มต้นให้ครบ'}
            </p>
            <p className={cn('mt-0.5 truncate text-[11px] leading-4 sm:text-xs', legacyDataMode ? 'text-amber-800 dark:text-amber-300/80' : 'text-slate-500 dark:text-slate-400')}>
              {legacyDataMode
                ? 'แอปใช้งานได้ แต่การแยกข้อมูลรายผู้ใช้จะสมบูรณ์หลังรัน migration ใน Supabase'
                : `พร้อมใช้งานแล้ว ${completed}/${setupItems.length} ส่วน`}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {!legacyDataMode && setupItems.map((item) => (
            <span
              key={item.label}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
                item.done
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-slate-200 bg-white text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400'
              )}
            >
              {item.done ? <CheckCircle2 size={11} /> : <Clock size={11} />}
              {item.label}
            </span>
          ))}
          <button
            type="button"
            onClick={() => navigate(legacyDataMode ? '/settings' : '/pipeline')}
            className={cn(
            'inline-flex h-8 items-center gap-1 rounded-full px-3.5 text-xs font-semibold transition-colors',
              legacyDataMode
                ? 'bg-amber-400 text-[#18181A] hover:bg-amber-500'
                : 'bg-[#222326] text-white hover:bg-[#33353A] dark:bg-[#FACC15] dark:text-[#18181A]'
            )}
          >
            {legacyDataMode ? 'เปิดตั้งค่า' : 'เริ่มเพิ่มดีล'}
            <ChevronRight size={13} />
          </button>
        </div>
      </div>
    </motion.section>
  );
}

function TrialBanner({ isTrialActive, isExpired, trialDaysLeft, trialMsLeft, isGuestAccount, openPaywall }) {
  const [dismissed, setDismissed] = useState(() => {
    return sessionStorage.getItem('nova_banner_dismissed') === '1';
  });
  const [countdown, setCountdown] = useState(trialMsLeft);

  useEffect(() => {
    if (!isGuestAccount || !isTrialActive) return;
    setCountdown(trialMsLeft);
    const interval = setInterval(() => {
      setCountdown(prev => Math.max(0, prev - 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [isGuestAccount, isTrialActive, trialMsLeft]);

  const handleDismiss = useCallback(() => {
    sessionStorage.setItem('nova_banner_dismissed', '1');
    setDismissed(true);
  }, []);

  if (dismissed && !isExpired) return null;
  if (!isTrialActive && !isExpired && !isGuestAccount) return null;

  const formatCountdown = (ms) => {
    if (ms <= 0) return 'หมดเวลา';
    const totalSecs = Math.floor(ms / 1000);
    const days = Math.floor(totalSecs / 86400);
    const hrs = Math.floor((totalSecs % 86400) / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (days > 0) return `${days} วัน ${hrs} ชม. ${mins} นาที`;
    if (hrs > 0) return `${hrs}:${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')} ชม.`;
    return `${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')} นาที`;
  };

  const TOTAL_MS = 3 * 24 * 60 * 60 * 1000;
  const progressRatio = isGuestAccount ? Math.max(0, Math.min(1, 1 - countdown / TOTAL_MS)) : 0;

  const urgency = countdown < 3600000 ? 'critical'
    : countdown < 86400000 ? 'warning'
    : 'normal';

  const themes = {
    normal: { bar: 'bg-[#FACC15]', icon: 'bg-[#FEF9C3] text-[#18181A] dark:bg-amber-400/15 dark:text-amber-300', badge: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300' },
    warning: { bar: 'bg-amber-500', icon: 'bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300', badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300' },
    critical: { bar: 'bg-rose-500', icon: 'bg-rose-100 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300', badge: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300' },
  };
  const theme = isExpired ? themes.critical : themes[urgency];

  return (
    <motion.section
      initial={{ opacity: 0, y: -10, height: 0 }}
      animate={{ opacity: 1, y: 0, height: 'auto' }}
      exit={{ opacity: 0, y: -10, height: 0 }}
      className="nova-trial-banner relative mb-3 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#1A1B1F]"
    >
      <div aria-hidden="true" className={cn('absolute inset-y-0 left-0 w-1', theme.bar)} />

      {isGuestAccount && isTrialActive && (
        <div className="h-1 w-full bg-slate-100 dark:bg-white/5">
          <motion.div
            className={cn('h-full', theme.bar)}
            initial={{ width: 0 }}
            animate={{ width: `${progressRatio * 100}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
        </div>
      )}

      <div className="relative z-10 px-3 py-2.5 md:px-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', theme.icon)}>
              {isExpired ? <AlertCircle size={16} /> : <Timer size={16} />}
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-slate-900 dark:text-white font-semibold text-xs sm:text-sm tracking-tight">
                  {isExpired
                    ? 'หมดเวลาทดลองใช้งาน'
                    : isGuestAccount
                      ? 'โหมด Sandbox (ทดลองใช้ฟรี)'
                      : `ช่วงทดลองใช้งาน — เหลือ ${trialDaysLeft} วัน`}
                </h3>
                {isGuestAccount && isTrialActive && (
                  <span className={cn('text-xs font-bold px-2 py-0.5 rounded-full border', theme.badge)}>
                    {formatCountdown(countdown)}
                  </span>
                )}
              </div>
              <p className="hidden text-slate-500 dark:text-slate-400 text-[11px] font-medium leading-4 sm:block">
                {isExpired
                  ? 'สมัครสมาชิกเพื่อเข้าถึงฐานข้อมูลส่วนตัวและฟีเจอร์ Pro อย่างต่อเนื่อง'
                  : isGuestAccount
                    ? 'ข้อมูลทดลองเล่นบันทึกชั่วคราวในเบราว์เซอร์ · สมัครสมาชิกเพื่อบันทึก Cloud และรับสิทธิ์ Pro'
                    : 'ทดลองใช้ครบ 3 วันฟรี! ปลดล็อคระบบ Premium ไม่มีข้อผูกมัด'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => openPaywall(isExpired ? 'trial_ended' : isGuestAccount ? 'guest_upgrade' : 'default')}
              className="whitespace-nowrap rounded-full bg-[#222326] hover:bg-[#33353A] dark:bg-[#FACC15] dark:hover:bg-[#EAB308] px-3.5 py-2 text-white dark:text-[#18181A] text-xs font-bold transition-colors cursor-pointer"
            >
              {isGuestAccount ? '✨ สมัครสมาชิก' : isExpired ? 'อัปเกรดทันที' : 'อัปเกรด Pro'}
            </button>
            {!isExpired && (
              <button
                onClick={handleDismiss}
                className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-500 dark:hover:text-white dark:hover:bg-white/10 rounded-lg transition-colors"
                title="ปิด"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.section>
  );
}

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const sidebarRef = useRef(null);
  const notifRef = useRef(null);

  const {
    isSidebarOpen,
    toggleSidebar,
    closeSidebar,
    monthlyTarget,
    setMonthlyTarget,
    setPendingOpenDeal,
    openQuickAdd,
    theme,
    toggleTheme,
  } = useAppStore();

  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 1024);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState('all');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);

  const { user, signOut } = useAuth();
  const userId = user?.id;
  const { data: myProfile } = useMyProfile(userId);
  const { data: deals = [], isSuccess: dealsLoaded } = useDeals();
  const { data: customers = [] } = useCustomers();
  const { data: settings } = useSettings();
  const { data: activities = [], isSuccess: activitiesLoaded } = useActivities();

  const { isPro, isTrialActive, isExpired, trialDaysLeft, trialMsLeft, isGuestAccount, isSuspended, openPaywall } = useSubscription();

  const hasPersonalTarget = Number(myProfile?.personal_target) > 0;
  const effectiveTarget = hasPersonalTarget ? myProfile.personal_target : monthlyTarget;
  const hasEffectiveTarget = Number(effectiveTarget) > 0;

  const { data: notifications = [] } = useNotifications(userId);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const dismiss = useDismissNotification();
  const dismissAll = useDismissAllNotifications();

  useProactiveEngine({ deals, customers, activities, monthlyTarget: effectiveTarget, userId, ready: dealsLoaded && activitiesLoaded });
  useAutoBackup();

  const unreadCount = useMemo(() => notifications.filter(n => !n.is_read).length, [notifications]);
  const totalCount = notifications.length;

  const filteredNotifications = useMemo(() => {
    if (notifFilter === 'critical') {
      return notifications.filter(n => n.priority === 'critical' || n.priority === 'high' || n.type === 'deal_at_risk' || n.type === 'deal_closing_overdue');
    }
    if (notifFilter === 'activities') {
      return notifications.filter(n => n.type === 'follow_up_overdue');
    }
    if (notifFilter === 'goals') {
      return notifications.filter(n => n.type === 'monthly_goal_at_risk' || n.type === 'deal_stale' || n.type === 'deal_closing_soon');
    }
    return notifications;
  }, [notifications, notifFilter]);

  const grouped = useMemo(() => {
    const map = {};
    for (const n of filteredNotifications) {
      if (!map[n.type]) map[n.type] = [];
      map[n.type].push(n);
    }
    const PRIO = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
    for (const type of Object.keys(map)) {
      map[type].sort((a, b) => (PRIO[a.priority] ?? 5) - (PRIO[b.priority] ?? 5) || new Date(b.created_at) - new Date(a.created_at));
    }
    return map;
  }, [filteredNotifications]);

  const displayName = useMemo(() => {
    if (!user) return 'User';
    return user.user_metadata?.full_name || user.email?.split('@')[0] || 'User';
  }, [user]);

  const displayInitial = displayName.charAt(0).toUpperCase();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
      }
      if (e.key.toLowerCase() === 'c' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        e.preventDefault();
        openQuickAdd();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [openQuickAdd]);

  useEffect(() => {
    if (settings?.monthly_target && settings.monthly_target !== monthlyTarget) {
      setMonthlyTarget(settings.monthly_target);
    }
  }, [settings, monthlyTarget, setMonthlyTarget]);

  useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!isNotifOpen) return;
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setIsNotifOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isNotifOpen]);

  const goalProgress = useMemo(() => {
    if (!deals || !effectiveTarget) return 0;
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const wonThisMonth = deals
      .filter(d => {
        if (d.stage !== 'won') return false;
        const parsed = parseYearMonth(d.actual_close_date || d.created_at);
        return parsed ? parsed.month === currentMonth && parsed.year === currentYear : false;
      })
      .reduce((s, d) => s + Number(d.value || 0), 0);
    return Math.min(100, Math.round((wonThisMonth / effectiveTarget) * 100));
  }, [deals, effectiveTarget]);

  const activeDealCount = useMemo(
    () => (deals || []).filter((d) => d.stage !== 'won' && d.stage !== 'lost').length,
    [deals]
  );

  if (isSuspended) {
    return (
      <div className="fixed inset-0 z-[9999] bg-slate-950/95 backdrop-blur-2xl flex items-center justify-center p-6 text-center select-none">
        <div className="max-w-md w-full bg-slate-900/70 border border-slate-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden space-y-6">
          <div className="w-16 h-16 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-2xl flex items-center justify-center mx-auto">
            <Lock size={32} />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-white tracking-tight">บัญชีของคุณถูกระงับการใช้งาน</h2>
            <p className="text-slate-400 text-sm leading-relaxed">
              ขออภัย บัญชีนี้ถูกสั่งระงับการเข้าใช้งานโดยผู้ดูแลระบบ กรุณาติดต่อผู้ดูแลระบบของคุณเพื่อขอข้อมูลเพิ่มเติม
            </p>
          </div>
          <div className="pt-4 border-t border-slate-800 flex flex-col gap-3">
            <button
              onClick={() => signOut()}
              className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-all active:scale-95 text-xs"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="crm-workspace crextio-shell flex h-[100dvh] w-full overflow-hidden text-[#18181A] dark:text-zinc-100 transition-colors duration-300">

      {/* MOBILE BACKDROP */}
      <AnimatePresence>
        {isSidebarOpen && !isDesktop && (
          <motion.button
            key="sidebar-backdrop"
            type="button"
            aria-label="ปิดเมนู"
            className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm lg:hidden"
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeSidebar}
          />
        )}
      </AnimatePresence>

      {/* MOBILE DRAWER (< lg only) */}
      {!isDesktop && (
        <motion.aside
          ref={sidebarRef}
          inert={!isSidebarOpen ? "" : undefined}
          initial={false}
          animate={{ x: isSidebarOpen ? 0 : '-100%', opacity: 1 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.22 }}
          className="lg:hidden fixed inset-y-0 left-0 z-50 w-[256px] flex flex-col flex-shrink-0 select-none bg-[#FAF9F5]/95 dark:bg-[#17181C]/95 backdrop-blur-xl shadow-2xl border-r border-black/[0.06] dark:border-white/10"
        >
          <div className="flex-1 flex flex-col min-w-0 py-5 px-4">
            {/* Brand Header */}
            <div className="flex items-center justify-between gap-2 pb-5 mb-2">
              <button
                type="button"
                onClick={() => {
                  navigate('/command');
                  closeSidebar();
                }}
                className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-[#222326] dark:bg-[#FACC15] text-[#FACC15] dark:text-[#18181A] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform shrink-0">
                  <Zap size={16} className="fill-current" />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5">
                    <span className="font-bold text-[#18181A] dark:text-white text-[14px] tracking-tight truncate">
                      Nova CRM
                    </span>
                    {isPro ? (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#FACC15] text-[#18181A] uppercase tracking-wider shrink-0">
                        PRO
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-white text-zinc-500 border border-black/[0.06] dark:bg-white/10 dark:text-white/60 dark:border-white/10 uppercase shrink-0">
                        Free
                      </span>
                    )}
                  </span>
                  <span className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 leading-none mt-1">
                    Sales Workspace
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={closeSidebar}
                aria-label="ปิดเมนู"
                className="p-1.5 rounded-full text-zinc-500 hover:text-zinc-900 hover:bg-white dark:text-white/50 dark:hover:text-white dark:hover:bg-white/10 transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            {/* Single Clean Navigation List */}
            <motion.nav
              id="sidebar-nav"
              variants={navContainerVariants}
              initial={false}
              animate="visible"
              className="flex-1 overflow-y-auto space-y-5 pr-0.5"
            >
              {/* Primary Section */}
              <div className="space-y-1">
                <p className="px-2.5 text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider mb-1.5">
                  Workspace
                </p>
                {navItems.slice(0, 3).map((item) => {
                  const isActive = location.pathname === item.to;
                  const badgeCount =
                    item.to === '/command' && unreadCount > 0 ? unreadCount
                    : item.to === '/pipeline' && activeDealCount > 0 ? activeDealCount
                    : null;
                  return (
                    <motion.div key={item.to} variants={navItemVariants} whileHover={{ x: 2 }} whileTap={{ scale: 0.98 }}>
                      <NavLink
                        to={item.to}
                        onClick={closeSidebar}
                        className={cn(
                          "group flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-full text-[13px] transition-all duration-150",
                          isActive
                            ? "bg-[#222326] dark:bg-[#FACC15] text-white dark:text-[#18181A] font-bold shadow-sm"
                            : "text-zinc-600 dark:text-zinc-400 font-medium hover:text-[#18181A] dark:hover:text-white hover:bg-white/80 dark:hover:bg-white/[0.06]"
                        )}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <item.icon size={16} strokeWidth={isActive ? 2.2 : 1.9} className={cn("shrink-0", isActive ? "text-[#FACC15] dark:text-[#18181A]" : "text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200")} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {badgeCount !== null && (
                          <span className={cn(
                            "text-[10px] font-bold px-2 py-0.5 rounded-full leading-none tabular-nums shrink-0",
                            isActive
                              ? "bg-[#FACC15] text-[#18181A] dark:bg-[#18181A] dark:text-[#FACC15]"
                              : "bg-black/[0.06] dark:bg-white/10 text-zinc-700 dark:text-zinc-300"
                          )}>
                            {badgeCount > 99 ? '99+' : badgeCount}
                          </span>
                        )}
                      </NavLink>
                    </motion.div>
                  );
                })}
              </div>

              {/* Reports & Tools */}
              <div className="space-y-1">
                <p className="px-2.5 text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider mb-1.5">
                  Reports & Tools
                </p>
                {navItems.slice(3).map((item) => {
                  const isActive = location.pathname === item.to;
                  return (
                    <motion.div key={item.to} variants={navItemVariants} whileHover={{ x: 2 }} whileTap={{ scale: 0.98 }}>
                      <NavLink
                        to={item.to}
                        onClick={closeSidebar}
                        className={cn(
                          "group flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-full text-[13px] transition-all duration-150",
                          isActive
                            ? "bg-[#222326] dark:bg-[#FACC15] text-white dark:text-[#18181A] font-bold shadow-sm"
                            : "text-zinc-600 dark:text-zinc-400 font-medium hover:text-[#18181A] dark:hover:text-white hover:bg-white/80 dark:hover:bg-white/[0.06]"
                        )}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <item.icon size={16} strokeWidth={isActive ? 2.2 : 1.9} className={cn("shrink-0", isActive ? "text-[#FACC15] dark:text-[#18181A]" : "text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200")} />
                          <span className="truncate">{item.label}</span>
                        </span>
                      </NavLink>
                    </motion.div>
                  );
                })}
              </div>
            </motion.nav>

            {/* Compact Monthly Target Progress */}
            <div className="pt-3 pb-2">
              <div className="rounded-3xl p-3.5 bg-white/85 dark:bg-[#1F2024] border border-black/[0.05] dark:border-white/[0.08] space-y-2 shadow-xs">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">เป้าหมายเดือนนี้</p>
                  <span className={cn(
                    "text-[10px] font-bold px-2 py-0.5 rounded-full leading-none",
                    goalProgress >= 100
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : goalProgress >= 75
                      ? "bg-[#FEF9C3] text-[#18181A] dark:bg-amber-400/20 dark:text-amber-300"
                      : "bg-[#F6F5F0] text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
                  )}>
                    {hasEffectiveTarget ? `${goalProgress}%` : '—'}
                  </span>
                </div>
                <p className="text-xs font-extrabold tracking-tight text-[#18181A] dark:text-white tabular-nums">
                  {hasEffectiveTarget ? formatCurrency(effectiveTarget) : <span className="text-zinc-500 dark:text-white/60 font-medium text-[11px]">ตั้งเป้าหมายเพื่อดูผล</span>}
                </p>
                <div className="h-1.5 w-full rounded-full bg-[#EFECE8] dark:bg-white/10 overflow-hidden">
                  {hasEffectiveTarget && <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${goalProgress}%` }}
                    transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                    className={cn(
                      'h-full rounded-full',
                      goalProgress >= 100
                        ? 'bg-emerald-500'
                        : 'bg-[#FACC15]'
                    )}
                  />}
                </div>
              </div>
            </div>

            {/* Compact User Profile & Settings Row */}
            <div className="pt-1">
              <div className="flex items-center gap-2 p-2 rounded-full bg-white/85 dark:bg-[#1F2024] border border-black/[0.05] dark:border-white/[0.08] shadow-xs">
                <button
                  type="button"
                  onClick={() => {
                    navigate('/settings');
                    closeSidebar();
                  }}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group pl-0.5"
                >
                  <div className="w-8 h-8 rounded-full bg-[#222326] dark:bg-[#FACC15] text-[#FACC15] dark:text-[#18181A] font-bold text-xs flex items-center justify-center shrink-0">
                    {displayInitial}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#18181A] dark:text-white truncate leading-tight group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">{displayName}</p>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate leading-none mt-0.5">{user?.email || 'sales@company.com'}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigate('/settings');
                    closeSidebar();
                  }}
                  title="ตั้งค่า"
                  aria-label="ตั้งค่า"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-500 hover:text-[#18181A] hover:bg-[#FEF9C3] dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                >
                  <Settings size={14} />
                </button>
              </div>
            </div>
          </div>
        </motion.aside>
      )}

      {/* MAIN CONTAINER (Crextio Sunlit Ivory Canvas + Top Floating Pill Bar) */}
      <div className="flex-1 flex flex-col overflow-hidden bg-transparent">

        {/* TOP FLOATING PILL BAR */}
        <header className="h-[72px] flex items-center justify-between gap-3 px-4 md:px-6 lg:px-8 pt-2 z-30 shrink-0 transition-colors duration-200">
          {/* Left: Mobile Toggle + Brand Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="เปิด/ปิดเมนู"
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-full text-zinc-700 hover:text-[#18181A] dark:text-zinc-200 bg-white/85 dark:bg-[#1D1E22]/90 border border-black/[0.06] dark:border-white/10 shadow-xs transition-all cursor-pointer"
            >
              <Menu size={18} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/command')}
              className="flex items-center gap-2 h-11 pl-2 pr-4 rounded-full bg-white/75 dark:bg-[#1D1E22]/85 backdrop-blur-md border border-black/[0.12] dark:border-white/15 shadow-[0_6px_22px_-8px_rgba(24,24,26,0.08)] hover:bg-white dark:hover:bg-[#222328] transition-all cursor-pointer group"
            >
              <span className="w-7 h-7 rounded-full bg-[#222326] dark:bg-[#FACC15] flex items-center justify-center text-[#FACC15] dark:text-[#18181A] transition-transform group-hover:scale-105">
                <Zap size={13} className="fill-current" />
              </span>
              <span className="font-bold text-sm text-[#18181A] dark:text-white tracking-tight">Nova</span>
              {isPro ? (
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#FACC15] text-[#18181A] uppercase tracking-wider">
                  PRO
                </span>
              ) : (
                <span className="hidden sm:inline-block text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-black/[0.05] text-zinc-600 dark:bg-white/10 dark:text-white/60 uppercase">
                  Free
                </span>
              )}
            </button>
          </div>

          {/* Center: Desktop Floating Navigation Pill Dock */}
          <nav
            aria-label="เมนูหลัก"
            className="hidden lg:flex items-center gap-1 p-1.5 rounded-full bg-white/80 dark:bg-[#1D1E22]/85 backdrop-blur-md border border-black/[0.06] dark:border-white/10 shadow-[0_8px_28px_-10px_rgba(24,24,26,0.09)]"
          >
            {navItems.map((item) => {
              const isActive = location.pathname === item.to;
              const badgeCount = item.to === '/pipeline' && activeDealCount > 0 ? activeDealCount : null;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "relative px-3.5 xl:px-4 py-2 rounded-full text-[13px] flex items-center gap-1.5 transition-colors duration-200 whitespace-nowrap",
                    isActive
                      ? "text-white dark:text-[#18181A] font-semibold"
                      : "text-zinc-600 dark:text-zinc-400 font-medium hover:text-[#18181A] dark:hover:text-white"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="crextioActiveNavPill"
                      transition={pillNavSpring}
                      className="absolute inset-0 rounded-full bg-[#222326] dark:bg-[#FACC15] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <item.icon size={14} strokeWidth={isActive ? 2.2 : 1.8} />
                    <span>{item.label}</span>
                    {badgeCount !== null && (
                      <span
                        className={cn(
                          "text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none tabular-nums",
                          isActive
                            ? "bg-[#FACC15] text-[#18181A] dark:bg-[#18181A] dark:text-[#FACC15]"
                            : "bg-black/[0.06] dark:bg-white/10 text-zinc-700 dark:text-zinc-300"
                        )}
                      >
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </span>
                    )}
                  </span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right: Utility Cluster */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Global Search Pill */}
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              aria-label="ค้นหา (Ctrl K)"
              title="ค้นหาดีล ลูกค้า รายงาน (Ctrl K)"
              className="hidden sm:flex items-center gap-2 px-3.5 h-10 rounded-full border border-black/[0.06] dark:border-white/10 bg-white/85 dark:bg-[#1D1E22]/85 backdrop-blur-md hover:border-amber-400/60 dark:hover:border-amber-400/40 transition-all group text-xs text-zinc-500 dark:text-zinc-300 shadow-2xs cursor-pointer"
            >
              <Search size={14} className="text-zinc-500 group-hover:text-[#18181A] dark:group-hover:text-[#FACC15] transition-colors" />
              <span className="hidden 2xl:inline">ค้นหา...</span>
              <kbd className="hidden xl:inline text-[10px] px-1.5 py-0.5 bg-black/[0.05] dark:bg-white/10 rounded-full text-zinc-500 dark:text-zinc-400 font-mono">⌘K</kbd>
            </button>

            {/* Quick Add Deal Pill (Crextio Warm Amber) */}
            <motion.button
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              onClick={() => openQuickAdd()}
              className="flex items-center gap-1.5 px-4 h-10 rounded-full font-bold text-xs md:text-[13px] bg-[#FACC15] hover:bg-[#EAB308] text-[#18181A] shadow-[0_6px_18px_-4px_rgba(250,204,21,0.48)] transition-all cursor-pointer"
              title="สร้างดีลใหม่ (กด C)"
            >
              <Plus size={15} strokeWidth={2.5} />
              <span className="hidden sm:inline">สร้างดีล</span>
            </motion.button>

            {/* Settings Pill */}
            <button
              type="button"
              onClick={() => navigate('/settings')}
              title="ตั้งค่า"
              aria-label="ตั้งค่า"
              className={cn(
                "hidden md:flex items-center justify-center gap-1.5 h-10 w-10 xl:w-auto xl:px-3.5 rounded-full border transition-all cursor-pointer shadow-2xs backdrop-blur-md text-xs font-semibold",
                location.pathname === '/settings'
                  ? "bg-[#222326] text-[#FACC15] border-[#222326] dark:bg-[#FACC15] dark:text-[#18181A]"
                  : "bg-white/85 dark:bg-[#1D1E22]/85 border-black/[0.06] dark:border-white/10 text-zinc-700 dark:text-zinc-200 hover:border-amber-400/60"
              )}
            >
              <Settings size={14} />
              <span className="hidden xl:inline">ตั้งค่า</span>
            </button>

            {/* Theme Toggle Pill */}
            <motion.button
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 500, damping: 25 }}
              onClick={toggleTheme}
              className="w-10 h-10 rounded-full flex items-center justify-center hover:border-amber-400/60 transition-all duration-200 text-zinc-600 hover:text-[#18181A] dark:text-zinc-300 dark:hover:text-white cursor-pointer border border-black/[0.06] dark:border-white/10 bg-white/85 dark:bg-[#1D1E22]/85 backdrop-blur-md shadow-2xs"
              title={theme === 'dark' ? 'เปลี่ยนเป็น Light Mode' : 'เปลี่ยนเป็น Dark Mode'}
            >
              {theme === 'dark' ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} className="text-zinc-700" />}
            </motion.button>

            {/* Notification Bell Pill */}
            <div className="relative" ref={notifRef}>
              <motion.button
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                aria-label="การแจ้งเตือน"
                onClick={() => setIsNotifOpen(v => !v)}
                className="relative w-10 h-10 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:border-amber-400/60 rounded-full transition-colors cursor-pointer border border-black/[0.06] dark:border-white/10 bg-white/85 dark:bg-[#1D1E22]/85 backdrop-blur-md shadow-2xs"
              >
                <Bell size={15} />
                {unreadCount > 0 && (
                  <motion.span
                    key={unreadCount}
                    initial={{ scale: 1.4 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#222326] dark:bg-[#FACC15] text-[#FACC15] dark:text-[#18181A] text-[10px] font-bold flex items-center justify-center shadow-xs"
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </motion.span>
                )}
              </motion.button>

              <AnimatePresence>
                {isNotifOpen && (
                  <motion.div
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 top-12 w-[380px] max-w-[90vw] bg-white/95 dark:bg-[#1C1D21]/95 backdrop-blur-xl rounded-[24px] border border-black/[0.07] dark:border-white/10 shadow-2xl z-50 overflow-hidden"
                  >
                    {/* Panel header */}
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-white/[0.08] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Bell size={14} className="text-[#18181A] dark:text-[#FACC15]" />
                        <span className="text-sm font-bold text-slate-900 dark:text-white">การแจ้งเตือน</span>
                        {unreadCount > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#FEF9C3] dark:bg-amber-400/20 text-[#18181A] dark:text-amber-300">{unreadCount} ใหม่</span>
                        )}
                      </div>
                      {totalCount > 0 && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => markAllRead.mutate(userId)}
                            className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-[#18181A] dark:hover:text-[#FACC15] px-2 py-1 rounded-lg transition-all"
                            title="อ่านทั้งหมด"
                          >
                            <CheckCheck size={12} />
                            <span className="hidden sm:inline">อ่านทั้งหมด</span>
                          </button>
                          <button
                            onClick={() => dismissAll.mutate(userId)}
                            className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-rose-600 px-2 py-1 rounded-lg transition-all"
                            title="ล้างทั้งหมด"
                          >
                            <Trash2 size={12} />
                            <span className="hidden sm:inline">ล้าง</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Filter tabs */}
                    <div className="px-3 py-2 border-b border-slate-100 dark:border-white/[0.06] flex items-center gap-1 bg-slate-50/50 dark:bg-white/[0.02]">
                      {[
                        { id: 'all', label: 'ทั้งหมด' },
                        { id: 'critical', label: 'เสี่ยง/วิกฤต' },
                        { id: 'activities', label: 'นัดหมาย' },
                        { id: 'goals', label: 'เป้าหมาย' },
                      ].map(tab => {
                        const count = tab.id === 'all' ? totalCount :
                                      tab.id === 'critical' ? notifications.filter(n => n.priority === 'critical' || n.priority === 'high' || n.type === 'deal_at_risk' || n.type === 'deal_closing_overdue').length :
                                      tab.id === 'activities' ? notifications.filter(n => n.type === 'follow_up_overdue').length :
                                      notifications.filter(n => n.type === 'monthly_goal_at_risk' || n.type === 'deal_stale' || n.type === 'deal_closing_soon').length;

                        const isActive = notifFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            onClick={() => setNotifFilter(tab.id)}
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[11px] font-bold transition-all flex items-center gap-1",
                              isActive
                                ? "bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A] shadow-2xs"
                                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                            )}
                          >
                            <span>{tab.label}</span>
                            {count > 0 && (
                              <span className={cn(
                                "text-[9px] px-1 rounded-full",
                                isActive ? "bg-[#FACC15] text-[#18181A] dark:bg-[#18181A] dark:text-[#FACC15]" : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                              )}>
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Notification list */}
                    <div className="max-h-[min(480px,calc(100vh-140px))] overflow-y-auto">
                      {filteredNotifications.length === 0 ? (
                        <div className="py-12 text-center space-y-2">
                          <CheckCircle2 size={26} className="text-emerald-500 mx-auto" />
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">ไม่มีการแจ้งเตือน 🎉</p>
                        </div>
                      ) : (
                        TYPE_ORDER.map(type => {
                          const items = grouped[type];
                          if (!items?.length) return null;
                          const section = TYPE_SECTION[type];
                          const Icon = section.icon;
                          return (
                            <div key={type}>
                              <div className={cn('px-4 py-1.5 border-b flex items-center gap-2', section.bg, section.border)}>
                                <Icon size={11} className={section.color} />
                                <span className={cn('text-[9px] font-bold uppercase tracking-wider', section.color)}>
                                  {section.label}
                                </span>
                                <span className={cn('ml-auto text-[9px] font-bold', section.color)}>{items.length}</span>
                              </div>
                              <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                                {items.map(notif => {
                                  const pcfg = PRIORITY_CONFIG[notif.priority] || PRIORITY_CONFIG.medium;
                                  return (
                                    <div
                                      key={notif.id}
                                      className={cn(
                                        'group flex items-start gap-3 px-4 py-2.5 border-l-2 transition-colors relative hover:bg-slate-50 dark:hover:bg-white/[0.04]',
                                        pcfg.bar, pcfg.bg,
                                      )}
                                    >
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (!notif.is_read) markRead.mutate(notif.id);
                                        }}
                                        className="flex-none mt-1 text-slate-400 hover:text-amber-500 transition-colors"
                                      >
                                        {notif.is_read ? (
                                          <CheckCircle2 size={14} className="text-emerald-500" />
                                        ) : (
                                          <div className="w-3.5 h-3.5 rounded-full border-2 border-slate-300 dark:border-slate-600 hover:border-amber-500" />
                                        )}
                                      </button>

                                      <button
                                        className="flex-1 min-w-0 text-left"
                                        onClick={() => {
                                          if (!notif.is_read) markRead.mutate(notif.id);
                                          if (notif.related_deal_id) {
                                            const deal = deals.find(d => d.id === notif.related_deal_id);
                                            if (deal) setPendingOpenDeal(deal);
                                            navigate('/pipeline');
                                          }
                                          setIsNotifOpen(false);
                                        }}
                                      >
                                        <p className={cn(
                                          'text-xs leading-snug truncate',
                                          notif.is_read ? 'font-medium text-slate-500 dark:text-slate-400' : 'font-bold text-slate-900 dark:text-white'
                                        )}>
                                          {notif.title}
                                        </p>
                                        <p className="text-[11px] truncate mt-0.5 text-slate-500 dark:text-slate-400">
                                          {notif.message}
                                        </p>
                                        <p className="text-[9px] text-slate-400 mt-1">{relativeTime(notif.created_at)}</p>
                                      </button>

                                      <button
                                        onClick={(e) => { e.stopPropagation(); dismiss.mutate(notif.id); }}
                                        className="flex-none p-1 text-slate-300 dark:text-slate-600 hover:text-slate-500 rounded opacity-0 group-hover:opacity-100 transition-all"
                                      >
                                        <X size={12} />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Avatar Pill */}
            <button
              type="button"
              onClick={() => navigate('/settings')}
              title={`${displayName} — ตั้งค่าบัญชี`}
              aria-label={`บัญชี ${displayName}`}
              className="hidden sm:flex w-10 h-10 rounded-full items-center justify-center bg-[#222326] dark:bg-[#FACC15] text-[#FACC15] dark:text-[#18181A] font-bold text-xs shadow-xs hover:scale-105 transition-transform cursor-pointer border-2 border-white dark:border-[#1D1E22]"
            >
              {displayInitial}
            </button>
          </div>
        </header>

        {/* MAIN CONTENT AREA (Sunlit Ivory Canvas) */}
        <main className="flex-1 overflow-y-auto bg-transparent transition-colors duration-300">
          <div className="px-4 py-3 md:px-6 md:py-4 lg:px-8 lg:pb-8 min-h-full max-w-[1520px] mx-auto">
            <TrialBanner
              isTrialActive={isTrialActive}
              isExpired={isExpired}
              trialDaysLeft={trialDaysLeft}
              trialMsLeft={trialMsLeft}
              isGuestAccount={isGuestAccount}
              openPaywall={openPaywall}
            />
            {!isGuestAccount && <SystemStatusBanner
              deals={deals}
              customers={customers}
              activities={activities}
              effectiveTarget={effectiveTarget}
              navigate={navigate}
            />}
            <Suspense fallback={
              <div className="flex-1 flex items-center justify-center min-h-[400px]">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-[#FEF9C3] dark:bg-amber-400/15 border border-amber-300/60 dark:border-amber-400/20">
                    <Loader2 className="animate-spin text-[#18181A] dark:text-[#FACC15]" size={22} />
                  </div>
                  <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400">กำลังโหลด...</p>
                </div>
              </div>
            }>
              <PageTransition key={location.pathname}>
                <Outlet />
              </PageTransition>
            </Suspense>
          </div>
        </main>
        <nav aria-label="เมนูหลักมือถือ" className="grid shrink-0 grid-cols-4 border-t border-black/[0.06] bg-white/90 backdrop-blur-md px-2 pt-1.5 dark:border-white/10 dark:bg-[#17181C]/95 lg:hidden" style={{ paddingBottom: 'max(6px, env(safe-area-inset-bottom))' }}>
          {navItems.slice(0, 3).map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} className={({ isActive }) => cn('flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-full mx-0.5 text-[11px] font-semibold transition-colors', isActive ? 'bg-[#222326] text-[#FACC15] dark:bg-[#FACC15] dark:text-[#18181A]' : 'text-zinc-600 dark:text-zinc-300')}>
              <Icon size={17} />{label}
            </NavLink>
          ))}
          <button type="button" onClick={toggleSidebar} aria-expanded={isSidebarOpen} className="flex min-h-11 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300"><Menu size={17} />เพิ่มเติม</button>
        </nav>
      </div>

      {/* MODALS */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        deals={deals}
        customers={customers}
      />
      <GlobalAddDealModal />
      <PaywallModal />
      <WelcomeModal />

      <AnimatePresence>
        {globalSearchOpen && (
          <GlobalSearch
            deals={deals || []}
            customers={customers || []}
            onNavigate={(type) => {
              setGlobalSearchOpen(false);
              if (type === 'deal') navigate('/pipeline');
              if (type === 'customer') navigate('/customers');
            }}
            onClose={() => setGlobalSearchOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
