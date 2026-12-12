import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUpRight,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FolderKanban,
  Loader2,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { useDeals } from "../hooks/useDeals";
import { useTeam } from "../hooks/useTeam";
import {
  useActivities,
  useAddActivity,
  useUpdateActivity,
} from "../hooks/useActivities";
import { useCommandCenterStats } from "../hooks/useCommandCenterStats";
import { useAuth } from "../hooks/useAuth";
import { useMyProfile } from "../hooks/useUserProfiles";
import { useSubscription } from "../hooks/useSubscription";
import { useAppStore } from "../store/useAppStore";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../components/ui/Dialog";
import QuickWinModal from "../components/pipeline/QuickWinModal";
import { formatCurrency, formatThaiDate } from "../lib/formatters";
import { STAGE_LABELS } from "../lib/constants";
import {
  bentoContainerVariants,
  bentoCardVariants,
  stemBarVariants,
  gaugeDrawTransition,
} from "../lib/animations";
import { cn } from "../lib/utils";

const REP_SWATCHES = ["#FACC15", "#222326", "#78716C", "#EAB308", "#A1A1AA"];
const THAI_WEEKDAYS = [
  { key: 1, short: "จ.", label: "จันทร์" },
  { key: 2, short: "อ.", label: "อังคาร" },
  { key: 3, short: "พ.", label: "พุธ" },
  { key: 4, short: "พฤ.", label: "พฤหัส" },
  { key: 5, short: "ศ.", label: "ศุกร์" },
  { key: 6, short: "ส.", label: "เสาร์" },
];

const getInitials = (name) => {
  const parts = String(name || "?")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const formatCompactBaht = (val) => {
  const num = Number(val || 0);
  if (num >= 1_000_000) return `฿${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `฿${Math.round(num / 1_000)}k`;
  return `฿${num.toLocaleString("th-TH")}`;
};

export default function CommandCenterPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: profile } = useMyProfile(user?.id);
  const dealsQuery = useDeals();
  const teamQuery = useTeam();
  const activitiesQuery = useActivities();

  const deals = useMemo(() => dealsQuery.data || [], [dealsQuery.data]);
  const team = useMemo(() => teamQuery.data || [], [teamQuery.data]);
  const activities = useMemo(
    () => activitiesQuery.data || [],
    [activitiesQuery.data],
  );

  const { setPendingOpenDeal, openPaywall, monthlyTarget } = useAppStore();
  const { shouldBlockBasic, isGuestAccount } = useSubscription();
  const addActivity = useAddActivity();
  const updateActivity = useUpdateActivity();

  const [scope, setScope] = useState("team");
  const [selectedRepId, setSelectedRepId] = useState("");
  const [chartMetric, setChartMetric] = useState("actual");
  const [openAccordion, setOpenAccordion] = useState("focus");
  const [timelineMode, setTimelineMode] = useState("week");
  const [taskFilter, setTaskFilter] = useState("today");
  const [taskDialog, setTaskDialog] = useState(false);
  const [quickWin, setQuickWin] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDeal, setTaskDeal] = useState("");
  const [taskDate, setTaskDate] = useState("");
  const [taskError, setTaskError] = useState("");
  const [taskLimit, setTaskLimit] = useState(5);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const personalTarget = Number(profile?.personal_target || 0);
  const teamTarget =
    team.reduce((sum, member) => sum + Number(member.goal || 0), 0) ||
    monthlyTarget;

  const selectedMember = useMemo(
    () => team.find((member) => member.id === selectedRepId) || null,
    [team, selectedRepId],
  );

  const filteredSourceDeals = useMemo(() => {
    if (scope === "team" && selectedRepId) {
      return deals.filter((deal) => deal.assigned_to === selectedRepId);
    }
    return deals;
  }, [deals, scope, selectedRepId]);

  const effectiveTeamTarget =
    selectedMember && scope === "team"
      ? Number(selectedMember.goal || monthlyTarget || 0)
      : teamTarget;

  const allStats = useCommandCenterStats(
    filteredSourceDeals,
    effectiveTeamTarget,
    user?.id,
    personalTarget,
  );
  const stats =
    scope === "mine" && allStats?.myStats ? allStats.myStats : allStats;
  const goal = scope === "mine" ? personalTarget : effectiveTeamTarget;

  const visibleDeals = useMemo(
    () =>
      scope === "mine"
        ? filteredSourceDeals.filter((deal) => deal.assigned_to === user?.id)
        : filteredSourceDeals,
    [scope, filteredSourceDeals, user?.id],
  );

  const dealMap = useMemo(
    () => new Map(visibleDeals.map((deal) => [deal.id, deal])),
    [visibleDeals],
  );

  const repLeaderboard = useMemo(() => {
    const currentDate = new Date(now);
    const currentMonth = currentDate.getMonth();
    const currentYear = currentDate.getFullYear();

    return team
      .map((member, idx) => {
        const memberDeals = deals.filter((d) => d.assigned_to === member.id);
        const wonMember = memberDeals.filter((d) => d.stage === "won");
        const lostMember = memberDeals.filter((d) => d.stage === "lost");
        const activeMember = memberDeals.filter(
          (d) => !["won", "lost"].includes(d.stage),
        );
        const wonThisMonth = wonMember.filter((d) => {
          const dt = new Date(
            d.actual_close_date || d.updated_at || d.created_at,
          );
          return (
            dt.getMonth() === currentMonth && dt.getFullYear() === currentYear
          );
        });
        const wonMonthValue = wonThisMonth.reduce(
          (sum, d) => sum + Number(d.value || 0),
          0,
        );
        const pipelineValue = activeMember.reduce(
          (sum, d) => sum + Number(d.value || 0),
          0,
        );
        const winRate =
          wonMember.length + lostMember.length > 0
            ? Math.round(
                (wonMember.length / (wonMember.length + lostMember.length)) *
                  100,
              )
            : 0;
        const memberGoal = Number(member.goal || 0);
        const goalPct =
          memberGoal > 0
            ? Math.min(100, Math.round((wonMonthValue / memberGoal) * 100))
            : 0;

        return {
          ...member,
          wonMonthValue,
          wonMonthCount: wonThisMonth.length,
          activeCount: activeMember.length,
          pipelineValue,
          winRate,
          goalPct,
          swatch: REP_SWATCHES[idx % REP_SWATCHES.length],
        };
      })
      .sort(
        (a, b) =>
          b.wonMonthValue - a.wonMonthValue ||
          b.pipelineValue - a.pipelineValue,
      );
  }, [team, deals, now]);

  const bestDeal = useMemo(() => {
    const active = visibleDeals.filter((d) => d.stage !== "lost");
    if (!active.length) return null;
    return [...active].sort(
      (a, b) => Number(b.value || 0) - Number(a.value || 0),
    )[0];
  }, [visibleDeals]);

  const pipelineMix = useMemo(() => {
    const valid = visibleDeals.filter((d) => d.stage !== "lost");
    const total = Math.max(1, valid.length);
    const won = valid.filter((d) => d.stage === "won").length;
    const neg = valid.filter((d) => d.stage === "negotiation").length;
    const mid = valid.filter((d) => d.stage === "proposal").length;
    const early = valid.filter((d) =>
      ["lead", "contact"].includes(d.stage),
    ).length;

    const toPct = (count) =>
      valid.length === 0 ? 25 : Math.max(14, Math.round((count / total) * 100));

    return [
      {
        id: "won",
        label: "ปิดการขาย",
        count: won,
        pct: Math.round((won / total) * 100),
        flexPct: toPct(won),
        variant: "charcoal",
      },
      {
        id: "negotiation",
        label: "ต่อรองราคา",
        count: neg,
        pct: Math.round((neg / total) * 100),
        flexPct: toPct(neg),
        variant: "amber",
      },
      {
        id: "proposal",
        label: "เสนอราคา",
        count: mid,
        pct: Math.round((mid / total) * 100),
        flexPct: toPct(mid),
        variant: "hatch",
      },
      {
        id: "early",
        label: "เริ่มต้น",
        count: early,
        pct: Math.round((early / total) * 100),
        flexPct: toPct(early),
        variant: "outline",
      },
    ];
  }, [visibleDeals]);

  const stemChartData = useMemo(() => {
    const raw = stats?.revenueStream || [];
    if (!raw.length) return [];
    const values = raw.map((item) =>
      Number(chartMetric === "actual" ? item.actual || 0 : item.forecast || 0),
    );
    const maxVal = Math.max(1, ...values);
    const peakIdx = values.reduce(
      (best, cur, idx) => (cur >= values[best] ? idx : best),
      0,
    );

    return raw.map((item, idx) => {
      const val = values[idx];
      const heightPct = val > 0 ? Math.max(18, Math.round((val / maxVal) * 100)) : 8;
      return {
        ...item,
        displayValue: val,
        heightPct,
        isPeak: idx === peakIdx && val > 0,
      };
    });
  }, [stats, chartMetric]);

  const endOfTodayTs = useMemo(() => {
    const d = new Date(now);
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }, [now]);

  // Deals already won or lost: their leftover open tasks (mostly auto-created
  // "ออก Invoice" / "ทบทวนใน 3 เดือน") were burying real follow-ups.
  const closedDealIds = useMemo(
    () =>
      new Set(
        deals
          .filter((deal) => ["won", "lost"].includes(deal.stage))
          .map((deal) => deal.id),
      ),
    [deals],
  );

  const relevantTasks = useMemo(
    () =>
      activities.filter(
        (task) =>
          task.scheduled_at &&
          (scope === "team" || dealMap.has(task.deal_id)) &&
          !(!task.completed_at && closedDealIds.has(task.deal_id)),
      ),
    [activities, scope, dealMap, closedDealIds],
  );

  const dueTasks = useMemo(
    () =>
      relevantTasks.filter(
        (task) =>
          !task.completed_at &&
          new Date(task.scheduled_at).getTime() <= endOfTodayTs,
      ),
    [relevantTasks, endOfTodayTs],
  );

  const completedTasksCount = useMemo(
    () => relevantTasks.filter((task) => Boolean(task.completed_at)).length,
    [relevantTasks],
  );

  const tasks = useMemo(
    () =>
      relevantTasks
        .filter((task) =>
          taskFilter === "done"
            ? Boolean(task.completed_at)
            : !task.completed_at &&
              (taskFilter === "today"
                ? new Date(task.scheduled_at).getTime() <= endOfTodayTs
                : new Date(task.scheduled_at).getTime() > endOfTodayTs),
        )
        .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at)),
    [relevantTasks, taskFilter, endOfTodayTs],
  );

  const timelineColumns = useMemo(() => {
    const byDay = new Map(THAI_WEEKDAYS.map((d) => [d.key, []]));

    if (timelineMode === "week") {
      relevantTasks
        .filter((task) => !task.completed_at)
        .slice(0, 12)
        .forEach((task, idx) => {
          const dt = new Date(task.scheduled_at);
          let dayNum = dt.getDay();
          if (dayNum === 0) dayNum = 6;
          const bucket = byDay.get(dayNum) || byDay.get(1);
          const linkedDeal = dealMap.get(task.deal_id);
          bucket.push({
            id: task.id,
            title: task.title,
            sub: linkedDeal?.company || "งานติดตาม",
            time: dt.toLocaleTimeString("th-TH", {
              hour: "2-digit",
              minute: "2-digit",
            }),
            dark: idx % 3 === 0,
            deal: linkedDeal || null,
          });
        });
    } else {
      visibleDeals
        .filter((d) => !["won", "lost"].includes(d.stage) && d.expected_close_date)
        .sort(
          (a, b) =>
            new Date(a.expected_close_date) - new Date(b.expected_close_date),
        )
        .slice(0, 12)
        .forEach((deal, idx) => {
          const dt = new Date(deal.expected_close_date);
          let dayNum = dt.getDay();
          if (dayNum === 0) dayNum = 6;
          const bucket = byDay.get(dayNum) || byDay.get(5);
          bucket.push({
            id: deal.id,
            title: deal.title || deal.company,
            sub: formatCompactBaht(deal.value),
            time: formatThaiDate(deal.expected_close_date),
            dark: deal.stage === "negotiation" || idx % 2 === 0,
            deal,
          });
        });
    }

    return THAI_WEEKDAYS.map((day) => ({
      ...day,
      items: (byDay.get(day.key) || []).slice(0, 2),
    }));
  }, [timelineMode, relevantTasks, dealMap, visibleDeals]);

  const hotDeals = stats?.hotDeals || [];
  const renewalDeals = stats?.renewalDeals || [];

  const openDeal = (deal) => {
    setPendingOpenDeal(deal);
    navigate("/pipeline");
  };
  const guardAction = (action) =>
    shouldBlockBasic
      ? openPaywall(isGuestAccount ? "default" : "trial_ended")
      : action();

  const openTaskDialog = () =>
    guardAction(() => {
      setTaskTitle("");
      setTaskDeal("");
      setTaskError("");
      setTaskDate(
        new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16),
      );
      setTaskDialog(true);
    });

  const saveTask = async (event) => {
    event.preventDefault();
    if (shouldBlockBasic) {
      openPaywall(isGuestAccount ? "default" : "trial_ended");
      return;
    }
    if (addActivity.isPending) return;
    const scheduledAt = new Date(taskDate);
    if (!taskTitle.trim() || !Number.isFinite(scheduledAt.getTime())) {
      setTaskError("กรุณากรอกชื่องานและวันเวลาที่ถูกต้อง");
      return;
    }
    try {
      setTaskError("");
      await addActivity.mutateAsync({
        type: "task",
        title: taskTitle.trim(),
        deal_id: taskDeal || null,
        scheduled_at: scheduledAt.toISOString(),
      });
      setTaskDialog(false);
      setTaskFilter("today");
    } catch (error) {
      console.error("Unable to create follow-up task", error);
      setTaskError(error.message || "บันทึกงานไม่สำเร็จ กรุณาลองอีกครั้ง");
    }
  };

  if (dealsQuery.isLoading || teamQuery.isLoading)
    return (
      <div className="nova-loading">
        <Loader2 className="animate-spin text-[#FACC15]" />
        กำลังเตรียมพื้นที่ทำงาน
      </div>
    );
  if (dealsQuery.isError || teamQuery.isError)
    return (
      <section className="crextio-card p-10 text-center flex flex-col items-center justify-center gap-3">
        <h1 className="text-lg font-bold text-[#18181A] dark:text-white">
          โหลดภาพรวมไม่สำเร็จ
        </h1>
        <p className="text-sm text-zinc-500">ลองโหลดข้อมูลอีกครั้ง</p>
        <Button
          onClick={() => {
            dealsQuery.refetch();
            teamQuery.refetch();
          }}
        >
          ลองอีกครั้ง
        </Button>
      </section>
    );

  const achievementPct = Math.round(stats?.achievementPercent || 0);
  const clampedGoalPct = Math.min(100, Math.max(0, achievementPct));
  const innerTickRadius = 54;
  const outerGaugeRadius = 66;
  const outerGaugeCirc = 2 * Math.PI * outerGaugeRadius;
  const outerGaugeOffset = outerGaugeCirc - (clampedGoalPct / 100) * outerGaugeCirc;

  const topThreeReps = repLeaderboard.slice(0, 3);
  const totalRepSales = Math.max(
    1,
    topThreeReps.reduce(
      (sum, r) => sum + Math.max(1, r.wonMonthValue || r.pipelineValue),
      0,
    ),
  );

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6 pb-8"
    >
      {/* ─── ZONE A & B: CREXTIO GREETING, PIPELINE PROPORTION BAR & FLOATING KPI COUNTERS ─── */}
      <motion.section
        variants={bentoCardVariants}
        className="flex flex-col xl:flex-row xl:items-end justify-between gap-6 pt-1"
      >
        {/* Left: Editorial Greeting + Scope Toggle + 4-Segment Pipeline Proportion Bar */}
        <div className="flex-1 min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-3xl sm:text-[38px] font-light tracking-[-0.03em] leading-tight text-[#18181A] dark:text-white">
                สวัสดี{profile?.full_name ? `, ` : ""}
                {profile?.full_name && (
                  <span className="font-semibold">{profile.full_name}</span>
                )}
              </h1>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                {new Date(now).toLocaleDateString("th-TH", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
                {" · "}
                มูลค่า Pipeline{" "}
                <span className="font-semibold text-[#18181A] dark:text-white tabular-nums">
                  {formatCurrency(stats?.totalPipelineValue || 0)}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {scope === "team" && team.length > 1 && (
                <select
                  aria-label="กรองตามพนักงานขาย"
                  value={selectedRepId}
                  onChange={(e) => setSelectedRepId(e.target.value)}
                  className="h-9 pl-3.5 pr-8 rounded-full border border-black/[0.08] dark:border-white/10 bg-white/85 dark:bg-[#1F2024] text-xs font-semibold text-[#18181A] dark:text-white outline-none focus:border-[#FACC15] cursor-pointer"
                >
                  <option value="">ทุกคนในทีม</option>
                  {team.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </select>
              )}

              <div className="inline-flex items-center p-1 rounded-full bg-white/80 dark:bg-[#1F2024] border border-black/[0.06] dark:border-white/10 shadow-2xs">
                <button
                  type="button"
                  aria-pressed={scope === "team"}
                  onClick={() => setScope("team")}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer",
                    scope === "team"
                      ? "bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A] shadow-xs"
                      : "text-zinc-500 hover:text-[#18181A] dark:text-zinc-400",
                  )}
                >
                  ภาพรวมทีม
                </button>
                <button
                  type="button"
                  aria-pressed={scope === "mine"}
                  onClick={() => setScope("mine")}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer",
                    scope === "mine"
                      ? "bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A] shadow-xs"
                      : "text-zinc-500 hover:text-[#18181A] dark:text-zinc-400",
                  )}
                >
                  ของฉัน
                </button>
              </div>
            </div>
          </div>

          {/* 4-Pill Pipeline Proportion Bar (Crextio Hero Strip) */}
          <div className="flex items-stretch gap-1.5 max-w-[680px]">
            {pipelineMix.map((seg) => (
              <div
                key={seg.id}
                style={{ width: `${seg.flexPct}%` }}
                className="flex flex-col gap-1.5 min-w-[56px]"
              >
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate pl-2">
                  {seg.label}
                </span>
                <button
                  type="button"
                  onClick={() => navigate("/pipeline")}
                  title={`${seg.label}: ${seg.count} ดีล (${seg.pct}%)`}
                  className={cn(
                    "h-10 w-full rounded-full px-3 flex items-center justify-between text-xs font-bold transition-all hover:scale-[1.01] cursor-pointer overflow-hidden",
                    seg.variant === "charcoal" &&
                      "bg-[#222326] text-white dark:bg-zinc-800",
                    seg.variant === "amber" &&
                      "bg-[#FACC15] text-[#18181A] shadow-xs",
                    seg.variant === "hatch" &&
                      "crextio-hatch border border-black/[0.08] dark:border-white/15 text-[#18181A] dark:text-white",
                    seg.variant === "outline" &&
                      "bg-white/75 dark:bg-white/[0.04] border border-black/[0.12] dark:border-white/15 text-zinc-700 dark:text-zinc-300",
                  )}
                >
                  <span className="tabular-nums">{seg.pct}%</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Right: 3 Giant Typographic Light-Weight KPI Counters */}
        <div className="flex flex-wrap items-end gap-6 sm:gap-9 xl:gap-11 shrink-0 pt-2 xl:pt-0">
          <button
            type="button"
            onClick={() => navigate("/pipeline")}
            className="group flex flex-col items-start text-left cursor-pointer"
          >
            <div className="flex items-end gap-2">
              <span className="mb-1.5 w-6 h-6 rounded-full bg-white/80 dark:bg-white/10 border border-black/[0.06] flex items-center justify-center text-zinc-600 dark:text-[#FACC15]">
                <Briefcase size={12} />
              </span>
              <span className="text-[44px] sm:text-[52px] font-extralight tracking-[-0.04em] leading-none text-[#18181A] dark:text-white tabular-nums group-hover:text-amber-600 dark:group-hover:text-[#FACC15] transition-colors">
                {stats?.activeCount || 0}
              </span>
            </div>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mt-1.5 pl-8">
              ดีลเปิดอยู่
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/analytics")}
            className="group flex flex-col items-start text-left cursor-pointer"
          >
            <div className="flex items-end gap-2">
              <span className="mb-1.5 w-6 h-6 rounded-full bg-[#FEF9C3] dark:bg-amber-400/20 flex items-center justify-center text-[#18181A] dark:text-[#FACC15]">
                <TrendingUp size={12} />
              </span>
              <span className="text-[44px] sm:text-[52px] font-extralight tracking-[-0.04em] leading-none text-[#18181A] dark:text-white tabular-nums group-hover:text-amber-600 dark:group-hover:text-[#FACC15] transition-colors">
                {stats?.winRate || 0}%
              </span>
            </div>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mt-1.5 pl-8">
              อัตราปิดสำเร็จ
            </span>
          </button>

          <button
            type="button"
            onClick={openTaskDialog}
            className="group flex flex-col items-start text-left cursor-pointer"
          >
            <div className="flex items-end gap-2">
              <span className="mb-1.5 w-6 h-6 rounded-full bg-[#222326] dark:bg-white/15 flex items-center justify-center text-[#FACC15]">
                <Clock size={12} />
              </span>
              <span className="text-[44px] sm:text-[52px] font-extralight tracking-[-0.04em] leading-none text-[#18181A] dark:text-white tabular-nums group-hover:text-amber-600 dark:group-hover:text-[#FACC15] transition-colors">
                {dueTasks.length}
              </span>
            </div>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mt-1.5 pl-8">
              งานวันนี้
            </span>
          </button>
        </div>
      </motion.section>

      {/* ─── BENTO GRID (4-COLUMN CREXTIO ASYMMETRIC ARCHITECTURE) ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* ══ COLUMN 1 (lg:col-span-3): BEST DEAL SPOTLIGHT + ACCORDION DETAILS ══ */}
        <div className="lg:col-span-3 flex flex-col gap-5">
          {/* Card 1: Best Deal Spotlight */}
          <motion.section
            variants={bentoCardVariants}
            className="relative rounded-[28px] overflow-hidden min-h-[252px] p-5 flex flex-col justify-between bg-gradient-to-br from-[#EFECE4] via-[#E5DEC9] to-[#D6CDB6] dark:from-[#26272B] dark:via-[#1F2024] dark:to-[#17181B] border border-white/80 dark:border-white/10 shadow-[0_14px_34px_-16px_rgba(24,24,26,0.16)] group cursor-pointer"
            onClick={() =>
              bestDeal ? openDeal(bestDeal) : navigate("/pipeline")
            }
          >
            {/* Warm Radial Highlight inside card */}
            <div className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-[#FACC15]/35 blur-2xl group-hover:scale-110 transition-transform duration-500" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#18181A]/85 via-[#18181A]/45 to-transparent" />

            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full bg-white/85 dark:bg-black/40 backdrop-blur-md text-[11px] font-bold text-[#18181A] dark:text-[#FACC15] inline-flex items-center gap-1.5 shadow-2xs">
                <Sparkles size={11} />
                {bestDeal
                  ? STAGE_LABELS[bestDeal.stage] || "ดีลเด่น"
                  : "ดีลแนะนำ"}
              </span>
              <span className="w-8 h-8 rounded-full bg-white/85 dark:bg-white/10 flex items-center justify-center text-[#18181A] dark:text-white group-hover:rotate-45 transition-transform">
                <ArrowUpRight size={15} />
              </span>
            </div>

            {bestDeal ? (
              <div className="relative z-10 flex items-end justify-between gap-3 pt-10">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-white leading-snug truncate">
                    {bestDeal.title || bestDeal.company}
                  </h2>
                  <p className="text-xs text-white/80 truncate mt-0.5">
                    {bestDeal.company || "ลูกค้าองค์กร"}
                  </p>
                </div>
                <span className="crextio-frosted shrink-0 px-3 py-1.5 rounded-full text-xs font-bold text-white tabular-nums">
                  {formatCompactBaht(bestDeal.value)}
                </span>
              </div>
            ) : (
              <div className="relative z-10 flex items-end justify-between gap-3 pt-10">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    เริ่มต้นสร้างดีลแรก
                  </h2>
                  <p className="text-xs text-white/80 mt-0.5">
                    คลิกเพื่อเปิด Pipeline
                  </p>
                </div>
                <span className="crextio-amber-pill px-3 py-1.5 rounded-full text-xs">
                  ดูบอร์ด
                </span>
              </div>
            )}
          </motion.section>

          {/* Card 2: Collapsible Details Accordion */}
          <motion.section
            variants={bentoCardVariants}
            className="crextio-card p-5 flex-1 flex flex-col justify-between"
          >
            <div className="divide-y divide-dotted divide-black/[0.12] dark:divide-white/10">
              {/* Row 1: Focus Deals */}
              <div className="py-2.5 first:pt-0">
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion((v) => (v === "focus" ? null : "focus"))
                  }
                  className="w-full flex items-center justify-between text-left py-1 cursor-pointer group"
                >
                  <span className="text-sm font-semibold text-[#18181A] dark:text-white flex items-center gap-2">
                    <span>ดีลที่ต้องเร่งปิด</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FEF9C3] text-[#18181A] dark:bg-amber-400/20 dark:text-[#FACC15]">
                      {hotDeals.length}
                    </span>
                  </span>
                  <ChevronDown
                    size={16}
                    className={cn(
                      "text-zinc-400 transition-transform duration-200",
                      openAccordion === "focus" && "rotate-180 text-[#18181A] dark:text-white",
                    )}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {openAccordion === "focus" && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="pt-2 space-y-2">
                        {hotDeals.slice(0, 3).length === 0 ? (
                          <p className="text-xs text-zinc-500 py-2">
                            ยังไม่มีดีลเร่งด่วนในตอนนี้
                          </p>
                        ) : (
                          hotDeals.slice(0, 3).map((deal) => (
                            <button
                              key={deal.id}
                              type="button"
                              onClick={() => openDeal(deal)}
                              className="w-full flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#F6F5F0]/90 dark:bg-white/[0.04] hover:bg-[#FEF9C3]/65 dark:hover:bg-white/[0.08] transition-colors text-left cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#18181A] dark:text-white truncate">
                                  {deal.title || deal.company}
                                </p>
                                <p className="text-[10px] text-zinc-500 truncate">
                                  {STAGE_LABELS[deal.stage] || deal.stage}
                                </p>
                              </div>
                              <span className="text-xs font-bold text-[#18181A] dark:text-[#FACC15] shrink-0 tabular-nums">
                                {formatCompactBaht(deal.value)}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Row 2: Renewals */}
              <div className="py-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion((v) =>
                      v === "renewals" ? null : "renewals",
                    )
                  }
                  className="w-full flex items-center justify-between text-left py-1 cursor-pointer"
                >
                  <span className="text-sm font-semibold text-[#18181A] dark:text-white flex items-center gap-2">
                    <span>ดีลต่ออายุ</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/10 text-zinc-600 dark:text-zinc-300">
                      {renewalDeals.length}
                    </span>
                  </span>
                  <ChevronDown
                    size={16}
                    className={cn(
                      "text-zinc-400 transition-transform duration-200",
                      openAccordion === "renewals" && "rotate-180 text-[#18181A] dark:text-white",
                    )}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {openAccordion === "renewals" && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="pt-2 space-y-1.5">
                        {renewalDeals.slice(0, 3).length === 0 ? (
                          <p className="text-xs text-zinc-500 py-1.5">
                            ไม่มีรอบต่ออายุใกล้ถึงกำหนด
                          </p>
                        ) : (
                          renewalDeals.slice(0, 3).map((deal) => (
                            <button
                              key={deal.id}
                              type="button"
                              onClick={() => openDeal(deal)}
                              className="w-full flex items-center justify-between p-2 rounded-xl bg-[#F6F5F0]/80 dark:bg-white/[0.04] hover:bg-[#FEF9C3]/60 text-left cursor-pointer"
                            >
                              <span className="text-xs font-medium truncate">
                                {deal.company || deal.title}
                              </span>
                              <span className="text-[11px] font-bold tabular-nums">
                                {formatThaiDate(deal.renewal_date)}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Row 3: Forecast */}
              <div className="py-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion((v) =>
                      v === "forecast" ? null : "forecast",
                    )
                  }
                  className="w-full flex items-center justify-between text-left py-1 cursor-pointer"
                >
                  <span className="text-sm font-semibold text-[#18181A] dark:text-white">
                    คาดการณ์ยอดปิดเดือนนี้
                  </span>
                  <ChevronDown
                    size={16}
                    className={cn(
                      "text-zinc-400 transition-transform duration-200",
                      openAccordion === "forecast" && "rotate-180 text-[#18181A] dark:text-white",
                    )}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {openAccordion === "forecast" && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="pt-2 grid grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-2xl bg-[#F6F5F0] dark:bg-white/[0.04]">
                          <p className="text-[10px] text-zinc-500">Commit</p>
                          <p className="text-xs font-bold text-[#18181A] dark:text-white mt-0.5 tabular-nums">
                            {formatCompactBaht(stats?.commitValue || 0)}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-2xl bg-[#FEF9C3]/75 dark:bg-amber-400/15">
                          <p className="text-[10px] text-zinc-600 dark:text-amber-300">
                            Best Case
                          </p>
                          <p className="text-xs font-bold text-[#18181A] dark:text-white mt-0.5 tabular-nums">
                            {formatCompactBaht(stats?.bestCaseValue || 0)}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Row 4: Quick Shortcuts */}
              <div className="pt-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion((v) =>
                      v === "shortcuts" ? null : "shortcuts",
                    )
                  }
                  className="w-full flex items-center justify-between text-left py-1 cursor-pointer"
                >
                  <span className="text-sm font-semibold text-[#18181A] dark:text-white">
                    ทางลัดจัดการงาน
                  </span>
                  <ChevronDown
                    size={16}
                    className={cn(
                      "text-zinc-400 transition-transform duration-200",
                      openAccordion === "shortcuts" && "rotate-180 text-[#18181A] dark:text-white",
                    )}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {openAccordion === "shortcuts" && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="pt-2 flex flex-wrap gap-1.5">
                        {[
                          { label: "กระดานดีล", to: "/pipeline" },
                          { label: "รายชื่อลูกค้า", to: "/customers" },
                          { label: "รายงานเชิงลึก", to: "/analytics" },
                          { label: "ตั้งเป้าหมาย", to: "/settings" },
                        ].map((link) => (
                          <button
                            key={link.to}
                            type="button"
                            onClick={() => navigate(link.to)}
                            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#F6F5F0] dark:bg-white/[0.06] hover:bg-[#222326] hover:text-white dark:hover:bg-[#FACC15] dark:hover:text-[#18181A] transition-colors cursor-pointer"
                          >
                            {link.label}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.section>
        </div>

        {/* ══ CENTER SPAN (lg:col-span-6): TOP 2 CARDS (STEM BARS + RADIAL GAUGE) + BOTTOM TIMELINE ══ */}
        <div className="lg:col-span-6 flex flex-col gap-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Card 3: Crextio Revenue Progress (Thin Stem + Dot Bars) */}
            <motion.section
              variants={bentoCardVariants}
              className="crextio-card p-5 flex flex-col justify-between min-h-[252px]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#18181A] dark:text-white">
                    ยอดขาย 6 เดือน
                  </h2>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-light tracking-[-0.03em] text-[#18181A] dark:text-white tabular-nums">
                      {formatCompactBaht(stats?.totalWonValue || 0)}
                    </span>
                    {typeof stats?.growthPercent === "number" && (
                      <span
                        className={cn(
                          "text-[11px] font-bold px-2 py-0.5 rounded-full",
                          stats.growthPercent >= 0
                            ? "bg-[#FEF9C3] text-[#18181A] dark:bg-amber-400/20 dark:text-[#FACC15]"
                            : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
                        )}
                      >
                        {stats.growthPercent >= 0 ? "+" : ""}
                        {stats.growthPercent}%
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/sales")}
                  title="เปิดหน้าบันทึกยอดขาย"
                  aria-label="เปิดหน้าบันทึกยอดขาย"
                  className="w-9 h-9 rounded-full bg-[#F6F5F0] dark:bg-white/[0.06] hover:bg-[#222326] hover:text-white dark:hover:bg-[#FACC15] dark:hover:text-[#18181A] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <ArrowUpRight size={15} />
                </button>
              </div>

              {/* Actual vs Forecast mini switch */}
              <div className="inline-flex items-center self-start p-0.5 rounded-full bg-[#F6F5F0] dark:bg-white/[0.05] my-2">
                {[
                  { id: "actual", label: "ยอดปิดจริง" },
                  { id: "forecast", label: "คาดการณ์" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setChartMetric(opt.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer",
                      chartMetric === opt.id
                        ? "bg-white dark:bg-[#2A2B30] text-[#18181A] dark:text-white shadow-2xs"
                        : "text-zinc-500 dark:text-zinc-400",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Thin Stem + Bottom Dot Bars (Crextio #25121521 style) */}
              <div className="flex items-end justify-between gap-2 h-[126px] pt-6 px-1">
                {stemChartData.length === 0 ? (
                  <p className="text-xs text-zinc-400 m-auto">
                    ยังไม่มีข้อมูลยอดขายรายเดือน
                  </p>
                ) : (
                  stemChartData.map((bar, idx) => (
                    <div
                      key={`${bar.label || idx}`}
                      className="flex-1 flex flex-col items-center justify-end h-full group relative"
                    >
                      {bar.isPeak && (
                        <div className="absolute -top-1 flex flex-col items-center pointer-events-none">
                          <span className="px-2 py-0.5 rounded-full bg-[#FACC15] text-[#18181A] text-[10px] font-bold whitespace-nowrap shadow-xs tabular-nums">
                            {formatCompactBaht(bar.displayValue)}
                          </span>
                          <span className="w-0 h-0 border-l-[4px] border-r-[4px] border-t-[4px] border-l-transparent border-r-transparent border-t-[#FACC15]" />
                        </div>
                      )}
                      <div className="flex-1 w-full flex flex-col items-center justify-end pt-6 pb-1.5">
                        <div className="flex-1 w-full flex items-end justify-center">
                          <motion.div
                            custom={idx}
                            variants={stemBarVariants}
                            style={{ height: `${bar.heightPct}%` }}
                            title={`${bar.label}: ${formatCurrency(bar.displayValue)}`}
                            className={cn(
                              "w-[7px] rounded-full origin-bottom transition-colors",
                              bar.isPeak
                                ? "bg-[#FACC15]"
                                : bar.displayValue > 0
                                  ? "bg-[#222326]/80 dark:bg-zinc-400 group-hover:bg-[#FACC15]"
                                  : "bg-zinc-200 dark:bg-zinc-700",
                            )}
                          />
                        </div>
                        <span
                          className={cn(
                            "mt-2 w-[6px] h-[6px] rounded-full transition-colors shrink-0",
                            bar.isPeak
                              ? "bg-[#FACC15]"
                              : bar.displayValue > 0
                                ? "bg-[#222326] dark:bg-zinc-200 group-hover:bg-[#FACC15]"
                                : "bg-zinc-300 dark:bg-zinc-700",
                          )}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate max-w-full">
                        {bar.label}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </motion.section>

            {/* Card 4: Monthly Goal Dual-Layer Ticked Radial Gauge */}
            <motion.section
              variants={bentoCardVariants}
              className="crextio-card p-5 flex flex-col justify-between min-h-[252px]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#18181A] dark:text-white">
                    เป้าหมายเดือนนี้
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {goal > 0
                      ? `เป้า ${formatCompactBaht(goal)}`
                      : "ยังไม่ได้กำหนดเป้า"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/analytics")}
                  title="ดูรายงานเป้าหมาย"
                  aria-label="ดูรายงานเป้าหมาย"
                  className="w-9 h-9 rounded-full bg-[#F6F5F0] dark:bg-white/[0.06] hover:bg-[#222326] hover:text-white dark:hover:bg-[#FACC15] dark:hover:text-[#18181A] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <ArrowUpRight size={15} />
                </button>
              </div>

              {/* Dual-Layer SVG Ticked Radial Gauge */}
              <div className="relative flex items-center justify-center my-2">
                <svg
                  width="156"
                  height="156"
                  viewBox="0 0 156 156"
                  className="-rotate-90"
                >
                  {/* Inner Dotted Tick Scale */}
                  <circle
                    cx="78"
                    cy="78"
                    r={innerTickRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    strokeDasharray="1.5 5.5"
                    className="text-zinc-300 dark:text-zinc-700"
                  />
                  {/* Outer Track */}
                  <circle
                    cx="78"
                    cy="78"
                    r={outerGaugeRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    className="text-black/[0.04] dark:text-white/[0.06]"
                  />
                  {/* Outer Active Amber Arc */}
                  <motion.circle
                    cx="78"
                    cy="78"
                    r={outerGaugeRadius}
                    fill="none"
                    stroke="#FACC15"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={outerGaugeCirc}
                    initial={{ strokeDashoffset: outerGaugeCirc }}
                    animate={{ strokeDashoffset: outerGaugeOffset }}
                    transition={gaugeDrawTransition}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[28px] font-light tracking-[-0.04em] text-[#18181A] dark:text-white tabular-nums leading-none">
                    {goal > 0 ? `${achievementPct}%` : "—"}
                  </span>
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-1">
                    {formatCompactBaht(stats?.wonThisWeekValue || 0)}
                  </span>
                </div>
              </div>

              {/* Quick Win Controls: White Circle Pills + Dark Charcoal Anchor */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2 flex-1">
                  <button
                    type="button"
                    onClick={() => guardAction(() => setQuickWin(true))}
                    className="flex-1 h-9 px-3 rounded-full bg-white dark:bg-white/10 hover:bg-[#FEF9C3] border border-black/[0.06] dark:border-white/10 text-[#18181A] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                  >
                    <Plus size={14} />
                    <span>บันทึกยอด</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/sales")}
                    title="สรุปยอดขายรายเดือน"
                    aria-label="สรุปยอดขายรายเดือน"
                    className="w-9 h-9 rounded-full bg-white dark:bg-white/10 hover:bg-[#FEF9C3] border border-black/[0.06] dark:border-white/10 flex items-center justify-center text-[#18181A] dark:text-white transition-colors cursor-pointer shadow-2xs shrink-0"
                  >
                    <TrendingUp size={14} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/settings")}
                  title="ตั้งค่าเป้าหมาย"
                  aria-label="ตั้งค่าเป้าหมาย"
                  className="w-9 h-9 rounded-full bg-[#222326] hover:bg-[#33353A] dark:bg-[#FACC15] dark:hover:bg-[#EAB308] text-white dark:text-[#18181A] flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-sm"
                >
                  <Target size={15} />
                </button>
              </div>
            </motion.section>
          </div>

          {/* Card 5: Wide Horizontal Deal & Activity Timeline Schedule */}
          <motion.section
            variants={bentoCardVariants}
            className="crextio-card p-5 flex-1 flex flex-col justify-between"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-[#FEF9C3] dark:bg-amber-400/20 flex items-center justify-center text-[#18181A] dark:text-[#FACC15]">
                  <Calendar size={15} />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-[#18181A] dark:text-white">
                    ตารางนัดหมาย & ดีลใกล้ปิด
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    คลิกการ์ดเพื่อเปิดดีลหรือเพิ่มนัดติดตาม
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="inline-flex p-0.5 rounded-full bg-[#F6F5F0] dark:bg-white/[0.05]">
                  {[
                    { id: "week", label: "นัดหมายสัปดาห์นี้" },
                    { id: "closing", label: "กำหนดปิดดีล" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTimelineMode(tab.id)}
                      className={cn(
                        "px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer",
                        timelineMode === tab.id
                          ? "bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A]"
                          : "text-zinc-500 dark:text-zinc-400",
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={openTaskDialog}
                  title="เพิ่มนัดติดตาม"
                  aria-label="เพิ่มนัดติดตาม"
                  className="w-8 h-8 rounded-full bg-[#FACC15] hover:bg-[#EAB308] text-[#18181A] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Plus size={14} strokeWidth={2.5} />
                </button>
              </div>
            </div>

            {/* Time-Axis + Dotted Day Columns Schedule (Crextio style) */}
            <div className="flex gap-3 flex-1">
              <div className="hidden sm:flex flex-col justify-between pt-8 pb-2 text-[10px] font-medium text-zinc-400 dark:text-zinc-500 tabular-nums shrink-0">
                <span>09:00</span>
                <span>11:00</span>
                <span>14:00</span>
                <span>16:00</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 flex-1 min-h-[146px]">
                {timelineColumns.map((col, colIdx) => (
                  <div
                    key={col.key}
                    className={cn(
                      "px-2 py-1 flex flex-col gap-2",
                      colIdx > 0 &&
                        "border-l border-dashed border-black/[0.08] dark:border-white/[0.08]",
                    )}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 px-1 pb-1">
                      <span>{col.short}</span>
                      {col.items.length > 0 && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FACC15]" />
                      )}
                    </div>

                    {col.items.length === 0 ? (
                      <button
                        type="button"
                        onClick={openTaskDialog}
                        className="mt-auto mb-auto text-[11px] text-zinc-400 hover:text-[#18181A] dark:hover:text-[#FACC15] transition-colors py-3 text-center cursor-pointer"
                      >
                        + เพิ่มนัด
                      </button>
                    ) : (
                      <div className="space-y-2 my-auto">
                        {col.items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              item.deal ? openDeal(item.deal) : openTaskDialog()
                            }
                            className={cn(
                              "w-full text-left p-2 rounded-2xl transition-all hover:scale-[1.02] cursor-pointer shadow-2xs flex items-center justify-between gap-1.5",
                              item.dark
                                ? "bg-[#222326] text-white"
                                : "bg-white dark:bg-[#2A2B30] text-[#18181A] dark:text-white border border-black/[0.06] dark:border-white/10",
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-semibold leading-tight truncate">
                                {item.title}
                              </p>
                              <p
                                className={cn(
                                  "text-[10px] truncate mt-0.5",
                                  item.dark
                                    ? "text-white/65"
                                    : "text-zinc-500 dark:text-zinc-400",
                                )}
                              >
                                {item.sub}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "w-5 h-5 rounded-full text-[9px] font-bold flex items-center justify-center shrink-0",
                                item.dark
                                  ? "bg-[#FACC15] text-[#18181A]"
                                  : "bg-[#F6F5F0] dark:bg-white/10 text-[#18181A] dark:text-white",
                              )}
                            >
                              {getInitials(item.sub)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </motion.section>
        </div>

        {/* ══ COLUMN 4 (lg:col-span-3): TEAM PROPORTION PILLS + OVERLAPPING DARK CHECKLIST ══ */}
        <div className="lg:col-span-3 flex flex-col">
          {/* Card 6: Team Contribution Segmented Pill Card */}
          <motion.section
            variants={bentoCardVariants}
            className="crextio-card p-5 pb-9 relative z-0"
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-[#F6F5F0] dark:bg-white/10 flex items-center justify-center text-[#18181A] dark:text-[#FACC15]">
                  <Users size={13} />
                </span>
                <h2 className="text-sm font-semibold text-[#18181A] dark:text-white">
                  ผลงานทีมเดือนนี้
                </h2>
              </div>
              <span className="text-xs font-bold text-zinc-500 tabular-nums">
                {team.length} คน
              </span>
            </div>

            {topThreeReps.length === 0 ? (
              <p className="text-xs text-zinc-500 py-2">
                ยังไม่มีรายชื่อทีมขาย
              </p>
            ) : (
              <div className="space-y-3">
                {/* Multi-segment horizontal pill bar with vertical tick markers */}
                <div className="flex items-end gap-1">
                  {topThreeReps.map((rep, idx) => {
                    const rawShare = Math.round(
                      (Math.max(1, rep.wonMonthValue || rep.pipelineValue) /
                        totalRepSales) *
                        100,
                    );
                    const widthPct = Math.max(18, rawShare);
                    return (
                      <div
                        key={rep.id}
                        style={{ width: `${widthPct}%` }}
                        className="flex flex-col gap-1"
                      >
                        <div className="flex items-center gap-1 pl-1">
                          <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {rawShare}%
                          </span>
                          <span className="h-2.5 w-px bg-black/15 dark:bg-white/20" />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedRepId((cur) =>
                              cur === rep.id ? "" : rep.id,
                            )
                          }
                          title={`${rep.name}: ${formatCurrency(rep.wonMonthValue)}`}
                          style={{
                            backgroundColor:
                              idx === 0
                                ? "#FACC15"
                                : idx === 1
                                  ? "#222326"
                                  : "#D4D0C5",
                          }}
                          className="h-5 w-full rounded-full transition-opacity hover:opacity-85 cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Compact Legend */}
                <div className="space-y-1.5">
                  {topThreeReps.map((rep, idx) => (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() =>
                        setSelectedRepId((cur) =>
                          cur === rep.id ? "" : rep.id,
                        )
                      }
                      className={cn(
                        "w-full flex items-center justify-between text-xs px-2 py-1 rounded-xl transition-colors cursor-pointer",
                        selectedRepId === rep.id
                          ? "bg-[#FEF9C3] dark:bg-amber-400/20 font-semibold"
                          : "hover:bg-[#F6F5F0] dark:hover:bg-white/[0.04]",
                      )}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-5 h-5 rounded-full text-[9px] font-bold flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor:
                              idx === 0
                                ? "#FACC15"
                                : idx === 1
                                  ? "#222326"
                                  : "#E5E2DA",
                            color: idx === 1 ? "#FFFFFF" : "#18181A",
                          }}
                        >
                          {getInitials(rep.name)}
                        </span>
                        <span className="truncate text-[#18181A] dark:text-white">
                          {rep.name}
                        </span>
                      </span>
                      <span className="font-bold text-[#18181A] dark:text-white tabular-nums shrink-0">
                        {formatCompactBaht(rep.wonMonthValue || rep.pipelineValue)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.section>

          {/* Card 7: Overlapping Dark Charcoal Checklist Card with Stacked Card Lip */}
          <motion.section
            variants={bentoCardVariants}
            className="-mt-4 relative z-10 flex-1 flex flex-col"
          >
            <div
              aria-hidden="true"
              className="h-3 mx-3.5 -mb-1.5 rounded-t-[20px] bg-[#52535A]/65 dark:bg-zinc-700/60"
            />
            <div className="crextio-dark-card p-5 flex-1 flex flex-col justify-between relative z-10">
            <div>
              {/* Header with giant ratio */}
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    สิ่งที่ต้องทำต่อ
                  </h2>
                  <p className="text-[11px] text-white/55 mt-0.5">
                    งานติดตามลูกค้า
                  </p>
                </div>
                <span className="text-3xl font-light tracking-[-0.03em] text-white tabular-nums leading-none">
                  {completedTasksCount}
                  <span className="text-white/40 text-xl">
                    /{relevantTasks.length}
                  </span>
                </span>
              </div>

              {/* Filter Tabs + Add Button */}
              <div className="flex items-center justify-between gap-1.5 mb-3">
                <div className="inline-flex p-0.5 rounded-full bg-white/[0.08]">
                  {[
                    { id: "today", label: "วันนี้" },
                    { id: "upcoming", label: "ถัดไป" },
                    { id: "done", label: "เสร็จแล้ว" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setTaskFilter(tab.id);
                        setTaskLimit(5);
                      }}
                      className={cn(
                        "px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer",
                        taskFilter === tab.id
                          ? "bg-[#FACC15] text-[#18181A]"
                          : "text-white/65 hover:text-white",
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={openTaskDialog}
                  title="เพิ่มงานติดตาม"
                  aria-label="เพิ่มงานติดตาม"
                  className="w-7 h-7 rounded-full bg-white/[0.12] hover:bg-[#FACC15] text-white hover:text-[#18181A] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Plus size={14} />
                </button>
              </div>

              {/* Dark Task Rows */}
              <div className="space-y-2">
                {tasks.length === 0 ? (
                  <div className="py-8 text-center rounded-2xl border border-dashed border-white/10">
                    <FolderKanban
                      size={22}
                      className="mx-auto text-white/30 mb-1.5"
                    />
                    <p className="text-xs text-white/60">
                      ไม่มีงานค้างในหมวดนี้
                    </p>
                  </div>
                ) : (
                  tasks.slice(0, taskLimit).map((task) => {
                    const isDone = Boolean(task.completed_at);
                    const linkedDeal = dealMap.get(task.deal_id);
                    return (
                      <div
                        key={task.id}
                        className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.06] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            linkedDeal ? openDeal(linkedDeal) : openTaskDialog()
                          }
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <span
                            className={cn(
                              "w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors",
                              isDone
                                ? "bg-white/[0.08] text-white/40"
                                : "bg-white text-[#18181A]",
                            )}
                          >
                            <CheckCircle2 size={14} />
                          </span>
                          <div className="min-w-0">
                            <p
                              className={cn(
                                "text-xs font-medium truncate",
                                isDone
                                  ? "line-through text-white/45"
                                  : "text-white",
                              )}
                            >
                              {task.title}
                            </p>
                            <p className="text-[10px] text-white/50 truncate">
                              {linkedDeal?.company || formatThaiDate(task.scheduled_at)}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          disabled={updateActivity.isPending}
                          aria-label={
                            isDone ? "ยกเลิกเสร็จสิ้น" : "ทำเครื่องหมายว่าเสร็จสิ้น"
                          }
                          onClick={() =>
                            guardAction(() =>
                              updateActivity.mutate({
                                id: task.id,
                                updates: {
                                  completed_at: isDone
                                    ? null
                                    : new Date().toISOString(),
                                },
                              }),
                            )
                          }
                          className={cn(
                            "w-6 h-6 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer",
                            isDone
                              ? "bg-[#FACC15] text-[#18181A]"
                              : "border border-white/25 text-transparent hover:border-[#FACC15]",
                          )}
                        >
                          <Check size={12} strokeWidth={3} />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {tasks.length > taskLimit && (
              <button
                type="button"
                onClick={() => setTaskLimit((cur) => cur + 5)}
                className="mt-3 w-full py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white/80 transition-colors cursor-pointer"
              >
                ดูเพิ่มเติม ({tasks.length - taskLimit} งาน)
              </button>
            )}
            </div>
          </motion.section>
        </div>
      </div>

      {/* Follow-up Task Dialog */}
      <Dialog open={taskDialog} onOpenChange={setTaskDialog}>
        <DialogContent className="p-6">
          <DialogTitle>เพิ่มงานติดตาม</DialogTitle>
          <DialogDescription>
            ระบุสิ่งที่ต้องทำและกำหนดเวลา เพื่อจัดลำดับงานของคุณ
          </DialogDescription>
          <form onSubmit={saveTask} className="mt-5 space-y-4">
            <Input
              label="ชื่องาน"
              value={taskTitle}
              onChange={(event) => setTaskTitle(event.target.value)}
              required
              maxLength={200}
              autoFocus
            />
            <Input
              label="วันและเวลา"
              type="datetime-local"
              value={taskDate}
              onChange={(event) => setTaskDate(event.target.value)}
              required
            />
            <label className="block text-sm font-medium">
              เชื่อมกับดีล
              <select
                className="nova-form-select mt-2"
                value={taskDeal}
                onChange={(event) => setTaskDeal(event.target.value)}
              >
                <option value="">งานทั่วไป</option>
                {visibleDeals.map((deal) => (
                  <option key={deal.id} value={deal.id}>
                    {deal.title || deal.company}
                  </option>
                ))}
              </select>
            </label>
            {taskError && (
              <p role="alert" className="text-sm text-red-600">
                {taskError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTaskDialog(false)}
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={addActivity.isPending}
              >
                {addActivity.isPending ? "กำลังบันทึก…" : "บันทึกงาน"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <QuickWinModal open={quickWin} onOpenChange={setQuickWin} />
    </motion.div>
  );
}
