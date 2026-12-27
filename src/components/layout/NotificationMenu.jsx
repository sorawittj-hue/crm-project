import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, X } from 'lucide-react';
import {
  useDismissAllNotifications,
  useDismissNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from '../../hooks/useNotifications';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../lib/utils';
import { calendarDaysBetween } from '../../utils/workQueue';

const SECTIONS = [
  ['deal_at_risk', 'ดีลเสี่ยงหลุด'],
  ['deal_closing_overdue', 'เลยกำหนดปิด'],
  ['follow_up_overdue', 'นัดติดตาม'],
  ['deal_closing_soon', 'ใกล้วันปิด'],
  ['monthly_goal_at_risk', 'เป้าหมายเดือนนี้'],
  ['deal_stale', 'ดีลหยุดนิ่ง'],
];

const isUrgent = (n) =>
  ['critical', 'high'].includes(n.priority) || ['deal_at_risk', 'deal_closing_overdue'].includes(n.type);

const FILTERS = [
  { id: 'all', label: 'ทั้งหมด', match: () => true },
  { id: 'urgent', label: 'เร่งด่วน', match: isUrgent },
  { id: 'tasks', label: 'นัดหมาย', match: (n) => n.type === 'follow_up_overdue' },
  { id: 'goals', label: 'เป้าหมาย', match: (n) => ['monthly_goal_at_risk', 'deal_stale', 'deal_closing_soon'].includes(n.type) },
];

const PRIORITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };

function relativeTime(iso) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'เมื่อกี้';
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`;
  const days = calendarDaysBetween(iso, new Date());
  return days > 0 ? `${days} วันที่แล้ว` : `${Math.floor(minutes / 60)} ชม.ที่แล้ว`;
}

export default function NotificationMenu({ notifications, deals, userId }) {
  const navigate = useNavigate();
  const { setPendingOpenDeal } = useAppStore();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const dismiss = useDismissNotification();
  const dismissAll = useDismissAllNotifications();
  const [open, setOpen] = useState(false);
  const [filterId, setFilterId] = useState('all');
  const rootRef = useRef(null);

  const unread = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => !rootRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const sections = useMemo(() => {
    const { match } = FILTERS.find((f) => f.id === filterId);
    const visible = notifications.filter(match);
    return SECTIONS.map(([type, label]) => ({
      type,
      label,
      items: visible
        .filter((n) => n.type === type)
        .sort(
          (a, b) =>
            (PRIORITY_ORDER[a.priority] ?? 5) - (PRIORITY_ORDER[b.priority] ?? 5) ||
            new Date(b.created_at) - new Date(a.created_at),
        ),
    })).filter((s) => s.items.length);
  }, [notifications, filterId]);

  const openNotification = (n) => {
    if (!n.is_read) markRead.mutate(n.id);
    if (n.related_deal_id) {
      const deal = deals.find((d) => d.id === n.related_deal_id);
      if (deal) setPendingOpenDeal(deal);
      navigate('/pipeline');
    }
    setOpen(false);
  };

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread ? `การแจ้งเตือน ยังไม่อ่าน ${unread} รายการ` : 'การแจ้งเตือน'}
        aria-expanded={open}
        className="icon-btn relative"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-bad-fill px-1 text-[11px] font-semibold leading-none text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="การแจ้งเตือน"
          className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-line bg-surface shadow-pop sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[400px]"
        >
          <div className="flex items-center gap-1 px-4 pb-2 pt-3">
            <h2 className="mr-auto text-[15px] font-semibold text-ink">การแจ้งเตือน</h2>
            {notifications.length > 0 && (
              <>
                <button type="button" onClick={() => markAllRead.mutate(userId)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink-2 hover:bg-sunken hover:text-ink">
                  <CheckCheck size={14} /> อ่านทั้งหมด
                </button>
                <button type="button" onClick={() => dismissAll.mutate(userId)} className="rounded-md px-2 py-1 text-xs font-medium text-ink-2 hover:bg-sunken hover:text-bad">
                  ล้าง
                </button>
              </>
            )}
          </div>
          <div className="flex gap-1 overflow-x-auto border-b border-line px-3 pb-2 no-scrollbar">
            {FILTERS.map((f) => {
              const count = notifications.filter(f.match).length;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filterId === f.id}
                  onClick={() => setFilterId(f.id)}
                  className={cn(
                    'shrink-0 rounded-md px-2 py-1 text-[13px] transition-colors',
                    filterId === f.id ? 'bg-brand-soft font-medium text-brand-ink' : 'text-ink-2 hover:bg-sunken',
                  )}
                >
                  {f.label} {count > 0 && <span className="tabular-nums">{count}</span>}
                </button>
              );
            })}
          </div>

          <div className="max-h-[min(480px,calc(100dvh-180px))] overflow-y-auto overscroll-contain">
            {sections.length === 0 && (
              <p className="px-4 py-12 text-center text-sm text-ink-3">ไม่มีเรื่องที่ต้องรู้ตอนนี้</p>
            )}
            {sections.map((section) => (
              <section key={section.type}>
                <h3 className="sticky top-0 z-10 flex justify-between bg-surface px-4 pb-1 pt-3 text-xs font-medium text-ink-3">
                  {section.label} <span className="tabular-nums">{section.items.length}</span>
                </h3>
                {section.items.map((n) => (
                  <div key={n.id} className="group flex items-start gap-1 pl-4 pr-2 hover:bg-sunken">
                    <button type="button" onClick={() => openNotification(n)} className="min-w-0 flex-1 py-2.5 text-left">
                      <span className="flex items-center gap-2">
                        {!n.is_read && (
                          <span className={cn('h-2 w-2 shrink-0 rounded-full', isUrgent(n) ? 'bg-bad-fill' : 'bg-chart')} aria-label="ยังไม่อ่าน" />
                        )}
                        <span className={cn('truncate text-[13px]', n.is_read ? 'text-ink-2' : 'font-medium text-ink')}>{n.title}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-ink-3">
                        {n.message} · {relativeTime(n.created_at)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => dismiss.mutate(n.id)}
                      aria-label={`ลบการแจ้งเตือน ${n.title}`}
                      className="mt-2 rounded-md p-1.5 text-ink-3 hover:bg-line hover:text-ink sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover:opacity-100"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
