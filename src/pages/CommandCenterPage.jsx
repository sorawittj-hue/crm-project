import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  Loader2,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import SafeResponsiveContainer from "../components/charts/SafeResponsiveContainer";
import { formatCurrency, formatThaiDate } from "../lib/formatters";
import { STAGE_LABELS } from "../lib/constants";
import { cn } from "../lib/utils";

const CONTRIBUTOR_SWATCHES = [
  "#141416",
  "#D72F59",
  "#3F3F46",
  "#FB7191",
  "#78716C",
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

  const { setPendingOpenDeal, openPaywall, openQuickAdd, monthlyTarget } =
    useAppStore();
  const { shouldBlockBasic, isGuestAccount } = useSubscription();
  const addActivity = useAddActivity();
  const updateActivity = useUpdateActivity();

  const [scope, setScope] = useState("team");
  const [selectedRepId, setSelectedRepId] = useState(null);
  const [expandedRepId, setExpandedRepId] = useState(null);
  const [chartMetric, setChartMetric] = useState("actual");
  const [taskFilter, setTaskFilter] = useState("today");
  const [taskDialog, setTaskDialog] = useState(false);
  const [quickWin, setQuickWin] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDeal, setTaskDeal] = useState("");
  const [taskDate, setTaskDate] = useState("");
  const [taskError, setTaskError] = useState("");
  const [taskLimit, setTaskLimit] = useState(8);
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
    if (selectedRepId) {
      return deals.filter((deal) => deal.assigned_to === selectedRepId);
    }
    return deals;
  }, [deals, selectedRepId]);

  const effectiveTeamTarget = selectedMember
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

    const rows = team.map((member) => {
      const memberDeals = deals.filter((d) => d.assigned_to === member.id);
      const wonMember = memberDeals.filter((d) => d.stage === "won");
      const lostMember = memberDeals.filter((d) => d.stage === "lost");
      const activeMember = memberDeals.filter(
        (d) => !["won", "lost"].includes(d.stage),
      );
      const wonThisMonth = wonMember.filter((d) => {
        const dt = new Date(d.actual_close_date || d.updated_at || d.created_at);
        return dt.getMonth() === currentMonth && dt.getFullYear() === currentYear;
      });
      const wonMonthValue = wonThisMonth.reduce(
        (sum, d) => sum + Number(d.value || 0),
        0,
      );
      const wonTotalValue = wonMember.reduce(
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
              (wonMember.length / (wonMember.length + lostMember.length)) * 100,
            )
          : 0;
      const memberGoal = Number(member.goal || 0);
      const goalPct =
        memberGoal > 0 ? Math.min(100, Math.round((wonMonthValue / memberGoal) * 100)) : 0;

      return {
        ...member,
        wonMonthValue,
        wonTotalValue,
        wonMonthCount: wonThisMonth.length,
        wonCount: wonMember.length,
        activeCount: activeMember.length,
        pipelineValue,
        totalDeals: memberDeals.length,
        winRate,
        goalPct,
        basisValue: wonMonthValue > 0 ? wonMonthValue : pipelineValue,
      };
    });

    const sorted = rows.sort(
      (a, b) =>
        b.wonMonthValue - a.wonMonthValue || b.pipelineValue - a.pipelineValue,
    );
    const totalBasis =
      sorted.reduce((sum, r) => sum + r.basisValue, 0) || 1;
    return sorted.map((row, idx) => ({
      ...row,
      sharePct: Math.max(
        sorted.length > 0 ? Math.round((row.basisValue / totalBasis) * 100) : 0,
        row.basisValue > 0 ? 4 : 0,
      ),
      swatch: CONTRIBUTOR_SWATCHES[idx % CONTRIBUTOR_SWATCHES.length],
    }));
  }, [team, deals, now]);

  const bestDeal = useMemo(() => {
    const active = visibleDeals.filter((d) => !["lost"].includes(d.stage));
    if (!active.length) return null;
    return [...active].sort(
      (a, b) => Number(b.value || 0) - Number(a.value || 0),
    )[0];
  }, [visibleDeals]);

  const stageCapsuleData = useMemo(() => {
    const stages = stats?.funnelData || [];
    const maxCount = Math.max(1, ...stages.map((s) => s.count || 0));
    const totalCount = Math.max(
      1,
      stages.reduce((sum, s) => sum + (s.count || 0), 0),
    );
    return stages.map((item) => ({
      ...item,
      heightPct: Math.max(20, Math.round(((item.count || 0) / maxCount) * 100)),
      sharePct: Math.round(((item.count || 0) / totalCount) * 100),
    }));
  }, [stats]);

  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const relevantTasks = activities.filter(
    (task) =>
      task.scheduled_at && (scope === "team" || dealMap.has(task.deal_id)),
  );
  const dueTasks = relevantTasks.filter(
    (task) =>
      !task.completed_at &&
      new Date(task.scheduled_at).getTime() <= endOfToday.getTime(),
  );
  const tasks = relevantTasks
    .filter((task) =>
      taskFilter === "done"
        ? Boolean(task.completed_at)
        : !task.completed_at &&
          (taskFilter === "today"
            ? new Date(task.scheduled_at).getTime() <= endOfToday.getTime()
            : new Date(task.scheduled_at).getTime() > endOfToday.getTime()),
    )
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));

  const hotDeals = stats?.hotDeals || [];
  const renewals = stats?.renewalDeals || [];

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
        <Loader2 className="animate-spin text-[#D72F59]" />
        กำลังเตรียมพื้นที่ทำงาน
      </div>
    );
  if (dealsQuery.isError || teamQuery.isError)
    return (
      <section className="porcelain-card p-10 text-center flex flex-col items-center justify-center gap-3">
        <h1 className="text-lg font-bold text-[#141416] dark:text-white">
          โหลดภาพรวมไม่สำเร็จ
        </h1>
        <p className="text-sm text-[#71717A]">ลองโหลดข้อมูลอีกครั้ง</p>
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

  const revenueStream = stats?.revenueStream || [];
  const maxStreamVal = Math.max(
    1,
    ...revenueStream.map((m) =>
      chartMetric === "actual" ? m.actual || 0 : m.forecast || 0,
    ),
  );
  const topRep = repLeaderboard[0] || null;
  const resolvedExpandedRepId =
    expandedRepId === "none" ? null : (expandedRepId ?? topRep?.id ?? null);
  const growthPct = stats?.growthPercent;
  const achievementPct = Math.round(stats?.achievementPercent || 0);

  return (
    <div className="space-y-6 pb-8">
      {/* ─── TOP COLLABORATOR STRIP & ACTIONS (Shakuro Header) ─── */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => guardAction(() => openQuickAdd?.())}
            aria-label="เพิ่มดีลใหม่"
            title="เพิ่มดีลใหม่"
            className="w-9 h-9 rounded-full border border-[#E5E0DA] dark:border-white/15 bg-white dark:bg-[#17171C] hover:border-[#D72F59] hover:text-[#D72F59] flex items-center justify-center text-[#141416] dark:text-white transition-colors"
          >
            <Plus size={16} />
          </button>

          <button
            type="button"
            onClick={() => setSelectedRepId(null)}
            className={cn(
              "h-9 px-3.5 rounded-full text-xs font-semibold border transition-all flex items-center gap-2",
              selectedRepId === null
                ? "bg-[#141416] text-white border-[#141416] dark:bg-white dark:text-[#141416]"
                : "bg-white dark:bg-[#17171C] text-[#71717A] border-[#EAE6E1] dark:border-white/10 hover:border-[#D72F59]/40",
            )}
          >
            ทุกคนในทีม
          </button>

          {repLeaderboard.slice(0, 4).map((member) => {
            const active = selectedRepId === member.id;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() =>
                  setSelectedRepId((prev) =>
                    prev === member.id ? null : member.id,
                  )
                }
                className={cn(
                  "h-9 pl-1.5 pr-3.5 rounded-full text-xs font-medium border transition-all flex items-center gap-2",
                  active
                    ? "bg-[#141416] text-white border-[#141416] shadow-sm dark:bg-[#D72F59] dark:border-[#D72F59]"
                    : "bg-white dark:bg-[#17171C] text-[#141416] dark:text-zinc-200 border-[#EAE6E1] dark:border-white/10 hover:border-[#D72F59]/50",
                )}
              >
                <span
                  className={cn(
                    "w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center text-white",
                    active ? "bg-[#D72F59] dark:bg-[#141416]" : "bg-[#141416]",
                  )}
                  style={
                    !active ? { backgroundColor: member.swatch } : undefined
                  }
                >
                  {getInitials(member.name)}
                </span>
                <span className="truncate max-w-[110px]">{member.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Black-Pill Segmented Scope Control */}
          <div className="inline-flex items-center p-1 rounded-full bg-[#F4F2F0] dark:bg-[#1F1F26] border border-[#EAE6E1] dark:border-white/10">
            <button
              type="button"
              aria-pressed={scope === "team"}
              onClick={() => setScope("team")}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all",
                scope === "team"
                  ? "bg-[#141416] text-white shadow-sm dark:bg-white dark:text-[#141416]"
                  : "text-[#71717A] hover:text-[#141416] dark:text-zinc-400",
              )}
            >
              ภาพรวมทีม
            </button>
            <button
              type="button"
              disabled={!user?.id}
              aria-pressed={scope === "mine"}
              onClick={() => setScope("mine")}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all disabled:opacity-40",
                scope === "mine"
                  ? "bg-[#141416] text-white shadow-sm dark:bg-white dark:text-[#141416]"
                  : "text-[#71717A] hover:text-[#141416] dark:text-zinc-400",
              )}
            >
              ของฉัน
            </button>
          </div>

          <Button
            variant="primary"
            onClick={() => guardAction(() => setQuickWin(true))}
          >
            <Plus size={15} className="mr-1.5" />
            บันทึกยอดขาย
          </Button>
        </div>
      </div>

      {/* ─── HERO REPORT SECTION (Giant Revenue + Top Sales + Jet-Black Best Deal + Mini KPIs) ─── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: Editorial Revenue Headline */}
        <section className="xl:col-span-5 porcelain-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#71717A]">
                {selectedMember ? `REPORT · ${selectedMember.name}` : "NEW REPORT"}
              </span>
              <span className="text-xs font-medium text-[#71717A]">
                {new Date(now).toLocaleDateString("th-TH", {
                  month: "long",
                  year: "numeric",
                })}
              </span>
            </div>

            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[#141416] dark:text-white mt-1.5">
              สวัสดี{profile?.full_name ? `, ${profile.full_name}` : ""}
              <span className="text-[#D72F59]">.</span>
            </h1>
            <p className="text-xs text-[#71717A] mt-0.5">
              ยอดขายที่ปิดสำเร็จเดือนนี้ (Revenue)
            </p>

            <div className="mt-5 flex flex-wrap items-baseline gap-3">
              <span className="text-[36px] sm:text-[42px] font-extrabold tracking-[-0.04em] leading-none text-[#141416] dark:text-white">
                {formatCurrency(stats?.totalWonValue || 0)}
              </span>

              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D72F59] text-white text-[11px] font-bold">
                  {growthPct !== null && growthPct !== undefined
                    ? `${growthPct >= 0 ? "+" : ""}${growthPct}%`
                    : `${achievementPct}% เป้า`}
                </span>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#141416] text-white text-[11px] font-semibold">
                  +{stats?.wonThisWeek || 0} สัปดาห์นี้
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#EAE6E1] dark:border-white/10">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#71717A]">
                เป้าหมาย {goal > 0 ? formatCurrency(goal) : "ยังไม่ได้กำหนด"}
              </span>
              <span className="font-bold text-[#141416] dark:text-white">
                {goal > 0 ? `${achievementPct}%` : "—"}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#F4F2F0] dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#D72F59] to-[#FB7191] transition-all duration-500"
                style={{
                  width: `${Math.min(100, Math.max(4, achievementPct))}%`,
                }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[11px] text-[#71717A]">
                {new Date(now).toLocaleDateString("th-TH", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </span>
              <button
                type="button"
                onClick={() => navigate("/sales")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D72F59] hover:underline"
              >
                รายงานยอดขาย <ArrowUpRight size={14} />
              </button>
            </div>
          </div>
        </section>

        {/* Right: Top Sales Card + Jet-Black Best Deal Card + 3 Compact KPIs */}
        <div className="xl:col-span-7 flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* White Card: Top Sales Rep */}
            <section className="md:col-span-4 porcelain-card p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#71717A]">
                  Top sales
                </span>
                <Award size={15} className="text-[#D72F59]" />
              </div>
              <div className="mt-3">
                <div className="text-2xl font-extrabold text-[#141416] dark:text-white tracking-tight">
                  {topRep ? topRep.wonMonthCount || topRep.wonCount : 0}
                  <span className="text-xs font-medium text-[#71717A] ml-1.5">
                    ดีล
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#D72F59] mt-0.5">
                  {formatCurrency(topRep?.wonMonthValue || 0)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate("/analytics")}
                className="mt-4 pt-3 border-t border-[#EAE6E1] dark:border-white/10 flex items-center justify-between text-left group"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-[#141416] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    {getInitials(topRep?.name)}
                  </span>
                  <span className="text-xs font-semibold text-[#141416] dark:text-white truncate">
                    {topRep?.name || "ทีมขาย"}
                  </span>
                </div>
                <ArrowUpRight
                  size={14}
                  className="text-[#71717A] group-hover:text-[#D72F59] shrink-0"
                />
              </button>
            </section>

            {/* Jet-Black High-Contrast Card: Best Deal */}
            <section className="md:col-span-4 shakuro-dark-card rounded-[22px] p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  Best deal
                </span>
                <span className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-[#FB7191]">
                  <Sparkles size={12} />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-extrabold text-white tracking-tight">
                  {formatCurrency(bestDeal?.value || 0)}
                </div>
                <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {bestDeal
                    ? STAGE_LABELS[bestDeal.stage] || bestDeal.stage
                    : "ยังไม่มีดีล"}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-200 truncate">
                  {bestDeal?.company || bestDeal?.title || "เพิ่มดีลแรก"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    bestDeal ? openDeal(bestDeal) : navigate("/pipeline")
                  }
                  aria-label="เปิดดีลมูลค่าสูงสุด"
                  className="w-7 h-7 rounded-full bg-white text-[#141416] hover:bg-[#D72F59] hover:text-white transition-colors flex items-center justify-center shrink-0"
                >
                  <ArrowUpRight size={14} />
                </button>
              </div>
            </section>

            {/* Compact 3-Metric Stack */}
            <div className="md:col-span-4 grid grid-cols-1 gap-2.5">
              <div className="porcelain-card px-4 py-3 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-medium text-[#71717A]">
                    Pipeline เปิดอยู่
                  </span>
                  <div className="text-base font-bold text-[#141416] dark:text-white">
                    {formatCurrency(stats?.totalPipelineValue || 0)}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#141416] text-white text-[11px] font-bold">
                  {stats?.activeCount || 0} ดีล
                </span>
              </div>

              <div className="porcelain-card px-4 py-3 flex items-center justify-between border-[#D72F59]/30">
                <div>
                  <span className="text-[11px] font-medium text-[#71717A]">
                    Win rate
                  </span>
                  <div className="text-base font-bold text-[#D72F59]">
                    {stats?.winRate || 0}%
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#FFF1F4] dark:bg-[#D72F59]/20 text-[#D72F59] text-[11px] font-bold">
                  <TrendingUp size={12} className="inline mr-1" />
                  ปิดสำเร็จ
                </span>
              </div>

              <div className="porcelain-card px-4 py-3 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-medium text-[#71717A]">
                    ติดตามวันนี้ / ต่ออายุ
                  </span>
                  <div className="text-base font-bold text-[#141416] dark:text-white">
                    {dueTasks.length} งาน · {renewals.length} ต่ออายุ
                  </div>
                </div>
                <Clock3 size={16} className="text-[#71717A]" />
              </div>
            </div>
          </div>

          {/* ─── CONTRIBUTOR PROPORTION PILL BAR ─── */}
          <section className="bg-[#F4F2F0] dark:bg-[#1B1B22] rounded-full p-1.5 pl-3 flex flex-wrap sm:flex-nowrap items-center gap-2 border border-[#EAE6E1] dark:border-white/10">
            <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {repLeaderboard.length > 0 ? (
                repLeaderboard.slice(0, 4).map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => setExpandedRepId(rep.id)}
                    style={{
                      flexGrow: Math.max(1, rep.sharePct),
                    }}
                    className="h-9 px-3 rounded-full bg-white dark:bg-[#141416] border border-[#EAE6E1] dark:border-white/10 flex items-center justify-between gap-2 min-w-[125px] hover:border-[#D72F59]/50 transition-colors"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded-full text-[9px] font-bold text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: rep.swatch }}
                      >
                        {getInitials(rep.name)}
                      </span>
                      <span className="text-xs font-bold text-[#141416] dark:text-white truncate">
                        {formatCurrency(rep.basisValue)}
                      </span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#71717A] shrink-0">
                      {rep.sharePct}%
                    </span>
                  </button>
                ))
              ) : (
                <span className="text-xs text-[#71717A] px-2">
                  ยังไม่มีข้อมูลสัดส่วนพนักงานขาย
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate("/analytics")}
              className="h-9 px-5 rounded-full bg-[#141416] text-white hover:bg-[#D72F59] text-xs font-semibold transition-colors shrink-0"
            >
              Details
            </button>
          </section>
        </div>
      </div>

      {/* ─── MIDDLE BENTO: STAGE BREAKDOWN + CAPSULE CHART (5) | LEADERBOARD + ROSE DRAWER (7) ─── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Stack (5 cols) */}
        <div className="xl:col-span-5 flex flex-col gap-5">
          {/* Card 1: Pipeline Stage List */}
          <section className="porcelain-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#71717A]">
                  STAGE BREAKDOWN
                </p>
                <h2 className="text-base font-bold text-[#141416] dark:text-white">
                  สัดส่วนตามขั้นตอน Pipeline
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate("/pipeline")}
                className="px-3 py-1 rounded-full border border-[#EAE6E1] dark:border-white/10 text-xs font-semibold text-[#141416] dark:text-zinc-200 hover:border-[#D72F59] hover:text-[#D72F59] transition-colors"
              >
                Pipeline ↗
              </button>
            </div>

            <div className="space-y-2.5">
              {stageCapsuleData.map((stage, idx) => (
                <div
                  key={stage.stage}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-[#FAF9F8] dark:bg-white/[0.03] border border-[#EAE6E1]/70 dark:border-white/5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                      style={{
                        backgroundColor:
                          idx === 0
                            ? "#D72F59"
                            : idx === 1
                              ? "#141416"
                              : "#52525B",
                      }}
                    >
                      {stage.count}
                    </span>
                    <span className="text-sm font-semibold text-[#141416] dark:text-white truncate">
                      {stage.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-[#141416] dark:text-white">
                      {formatCurrency(stage.value)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#EFECE8] dark:bg-white/10 text-[11px] font-semibold text-[#71717A] dark:text-zinc-300">
                      {stage.sharePct}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Card 2: Diagonal-Hatched Capsule Chart by Stage */}
          <section className="porcelain-card p-5 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#71717A]">
                  DEAL VELOCITY
                </p>
                <h2 className="text-base font-bold text-[#141416] dark:text-white">
                  ความหนาแน่นดีลแต่ละขั้น
                </h2>
              </div>
              <span className="text-xs font-medium text-[#71717A]">
                {stats?.activeCount || 0} ดีลเปิด
              </span>
            </div>

            <div className="grid grid-cols-4 gap-3 items-end h-[170px] pt-6">
              {stageCapsuleData.map((stage, idx) => (
                <div
                  key={stage.stage}
                  className="flex flex-col items-center gap-2 h-full justify-end"
                >
                  <div className="relative w-full max-w-[56px] h-[126px] rounded-2xl diagonal-hatch border border-[#EAE6E1] dark:border-white/10 flex items-end p-1 overflow-hidden">
                    <div
                      className={cn(
                        "w-full rounded-xl transition-all duration-500 flex items-start justify-center pt-1.5",
                        idx % 2 === 0
                          ? "bg-[#141416] text-white dark:bg-white dark:text-[#141416]"
                          : "bg-[#D72F59] text-white",
                      )}
                      style={{ height: `${stage.heightPct}%` }}
                    >
                      <span className="text-[10px] font-bold">
                        {stage.count}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-[#71717A] truncate max-w-full">
                    {stage.label}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Card (7 cols): Interactive Team Leaderboard + Signature Rose-Peach Drawer */}
        <section className="xl:col-span-7 porcelain-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#71717A]">
                  SALES LEADERBOARD
                </p>
                <h2 className="text-lg font-bold text-[#141416] dark:text-white">
                  ผลงานรายบุคคลในทีมขาย
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate("/settings")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F4F2F0] dark:bg-white/10 text-xs font-semibold text-[#141416] dark:text-white hover:bg-[#D72F59] hover:text-white transition-colors"
              >
                <Trophy size={13} />
                ตั้งเป้าทีม
              </button>
            </div>

            {repLeaderboard.length === 0 ? (
              <div className="nova-empty">
                <Users size={28} />
                <h3>ยังไม่มีข้อมูลสมาชิกทีม</h3>
                <p>เพิ่มสมาชิกทีมขายในหน้าตั้งค่าเพื่อเริ่มติดตามผลงาน</p>
                <Button variant="outline" onClick={() => navigate("/settings")}>
                  ไปหน้าตั้งค่าทีม
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-12 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                  <span className="col-span-5">พนักงานขาย</span>
                  <span className="col-span-3 text-right">ยอดปิดเดือนนี้</span>
                  <span className="col-span-2 text-center">ดีล</span>
                  <span className="col-span-2 text-right">Win %</span>
                </div>

                {repLeaderboard.slice(0, 5).map((rep) => {
                  const isExpanded = resolvedExpandedRepId === rep.id;
                  return (
                    <div
                      key={rep.id}
                      className={cn(
                        "rounded-[22px] border transition-all overflow-hidden",
                        isExpanded
                          ? "border-[#FAD2DC] dark:border-[#D72F59]/40 shadow-sm"
                          : "border-[#EAE6E1] dark:border-white/10 bg-white dark:bg-[#17171C]",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedRepId((prev) =>
                            prev === rep.id ? "none" : rep.id,
                          )
                        }
                        className="w-full grid grid-cols-12 items-center px-4 py-3 text-left hover:bg-[#FAF9F8] dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <div className="col-span-5 flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-8 h-8 rounded-full text-xs font-bold text-white flex items-center justify-center shrink-0"
                            style={{ backgroundColor: rep.swatch }}
                          >
                            {getInitials(rep.name)}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#141416] dark:text-white truncate">
                              {rep.name}
                            </div>
                            <div className="text-[11px] text-[#71717A] truncate">
                              {rep.role || "Sales Executive"}
                            </div>
                          </div>
                        </div>

                        <div className="col-span-3 text-right font-bold text-sm text-[#141416] dark:text-white">
                          {formatCurrency(rep.wonMonthValue)}
                        </div>

                        <div className="col-span-2 flex items-center justify-center gap-1">
                          <span className="px-2 py-0.5 rounded-full bg-[#141416] text-white text-[11px] font-bold">
                            {rep.wonMonthCount}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#F4F2F0] dark:bg-white/10 text-[#141416] dark:text-zinc-300 text-[11px] font-semibold">
                            {rep.activeCount}
                          </span>
                        </div>

                        <div className="col-span-2 flex items-center justify-end gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#141416] text-white text-[11px] font-bold">
                            {rep.winRate}%
                          </span>
                          {isExpanded ? (
                            <ChevronUp size={15} className="text-[#D72F59]" />
                          ) : (
                            <ChevronDown size={15} className="text-[#71717A]" />
                          )}
                        </div>
                      </button>

                      {/* Expandable Warm Rose-Peach Drawer (.shakuro-rose-drawer) */}
                      {isExpanded && (
                        <div className="shakuro-rose-drawer p-4 border-t border-[#FAD2DC]/70 dark:border-[#D72F59]/30 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap gap-1.5">
                              <span className="px-2.5 py-1 rounded-full bg-white/90 dark:bg-black/40 text-[11px] font-semibold text-[#141416] dark:text-white">
                                ปิดสำเร็จสะสม {formatCurrency(rep.wonTotalValue)}
                              </span>
                              <span className="px-2.5 py-1 rounded-full bg-white/90 dark:bg-black/40 text-[11px] font-semibold text-[#D72F59]">
                                ดีลทั้งหมด {rep.totalDeals} รายการ
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedRepId((prev) =>
                                  prev === rep.id ? null : rep.id,
                                )
                              }
                              className="px-3 py-1 rounded-full bg-[#D72F59] text-white text-[11px] font-bold hover:bg-[#BE2148] transition-colors"
                            >
                              {selectedRepId === rep.id
                                ? "แสดงทั้งทีม"
                                : "กรองเฉพาะคนนี้"}
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="rounded-2xl bg-white/90 dark:bg-black/30 p-3.5 border border-white dark:border-white/10">
                              <span className="text-[11px] font-medium text-[#71717A]">
                                มูลค่า Pipeline ที่ดูแล
                              </span>
                              <div className="text-lg font-extrabold text-[#141416] dark:text-white mt-0.5">
                                {formatCurrency(rep.pipelineValue)}
                              </div>
                            </div>
                            <div className="rounded-2xl bg-white/90 dark:bg-black/30 p-3.5 border border-white dark:border-white/10">
                              <div className="flex items-center justify-between text-[11px] font-medium text-[#71717A]">
                                <span>เป้าหมายรายเดือน</span>
                                <span className="font-bold text-[#D72F59]">
                                  {rep.goalPct}%
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[#F4F2F0] dark:bg-white/10 mt-2.5 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#D72F59]"
                                  style={{
                                    width: `${Math.max(4, rep.goalPct)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ─── BOTTOM DEEP DIVE: BERRY REVENUE + CHARTS (6) | DAILY TASKS & HOT DEALS (6) ─── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Berry Crimson Performance Card + Diagonal-Hatched Bars + Spline Chart */}
        <section className="xl:col-span-6 porcelain-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#71717A]">
                PLATFORM & REVENUE VALUE
              </p>
              <h2 className="text-lg font-bold text-[#141416] dark:text-white">
                เส้นทางยอดขาย 6 เดือน
              </h2>
            </div>

            {/* Black-Pill Segmented Chart Metric Toggle */}
            <div className="inline-flex items-center p-1 rounded-full bg-[#F4F2F0] dark:bg-[#1F1F26] border border-[#EAE6E1] dark:border-white/10">
              <button
                type="button"
                onClick={() => setChartMetric("actual")}
                className={cn(
                  "px-3 py-1 rounded-full text-xs font-semibold transition-all",
                  chartMetric === "actual"
                    ? "bg-[#141416] text-white dark:bg-white dark:text-[#141416]"
                    : "text-[#71717A] hover:text-[#141416]",
                )}
              >
                ยอดขายจริง
              </button>
              <button
                type="button"
                onClick={() => setChartMetric("forecast")}
                className={cn(
                  "px-3 py-1 rounded-full text-xs font-semibold transition-all",
                  chartMetric === "forecast"
                    ? "bg-[#141416] text-white dark:bg-white dark:text-[#141416]"
                    : "text-[#71717A] hover:text-[#141416]",
                )}
              >
                คาดการณ์
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
            {/* Solid Berry Crimson Hero Sub-Card */}
            <div className="md:col-span-5 shakuro-berry-card rounded-[22px] p-5 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/80">
                  {chartMetric === "actual" ? "ACTUAL CLOSED" : "WEIGHTED FORECAST"}
                </span>
                <div className="text-2xl font-extrabold text-white mt-2 tracking-tight">
                  {formatCurrency(
                    chartMetric === "actual"
                      ? stats?.totalWonValue || 0
                      : stats?.commitValue || 0,
                  )}
                </div>
                <p className="text-xs text-white/80 mt-1">
                  {chartMetric === "actual"
                    ? "ยอดขายที่ปิดได้เดือนนี้"
                    : "คาดการณ์ถ่วงน้ำหนัก (Commit >= 70%)"}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-white/20 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-white/80">Best case</span>
                  <span className="font-bold">
                    {formatCurrency(stats?.bestCaseValue || 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/80">ปิดเฉลี่ย (วัน)</span>
                  <span className="font-bold">
                    {stats?.avgDaysToClose !== null &&
                    stats?.avgDaysToClose !== undefined
                      ? `${stats.avgDaysToClose} วัน`
                      : "—"}
                  </span>
                </div>
              </div>
            </div>

            {/* Diagonal-Hatched Monthly Columns */}
            <div className="md:col-span-7 rounded-[22px] bg-[#FAF9F8] dark:bg-white/[0.03] border border-[#EAE6E1] dark:border-white/10 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-[#71717A] mb-3">
                <span className="font-semibold text-[#141416] dark:text-white">
                  เปรียบเทียบรายเดือน
                </span>
                <span>6 เดือนล่าสุด</span>
              </div>

              <div className="grid grid-cols-6 gap-2 items-end h-[135px]">
                {revenueStream.map((month, i) => {
                  const val =
                    chartMetric === "actual"
                      ? month.actual || 0
                      : month.forecast || 0;
                  const pct = Math.max(12, Math.round((val / maxStreamVal) * 100));
                  const isCurrent = i === revenueStream.length - 1;
                  return (
                    <div
                      key={month.name + i}
                      className="flex flex-col items-center gap-1.5 h-full justify-end"
                      title={`${month.name}: ${formatCurrency(val)}`}
                    >
                      <span className="text-[9px] font-bold text-[#71717A] truncate max-w-full">
                        {val > 0 ? formatCurrency(val) : "0"}
                      </span>
                      <div className="w-full h-[88px] rounded-xl diagonal-hatch-light border border-[#EAE6E1] dark:border-white/10 flex items-end p-0.5 overflow-hidden">
                        <div
                          className={cn(
                            "w-full rounded-lg transition-all duration-500",
                            isCurrent
                              ? "bg-[#D72F59]"
                              : "bg-[#141416] dark:bg-zinc-200",
                          )}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-[#71717A]">
                        {month.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sales Dynamic AreaChart */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#141416] dark:text-white">
                Sales dynamic (แนวโน้มต่อเนื่อง)
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#71717A]">
                <span className="w-2 h-2 rounded-full bg-[#D72F59]" />
                {chartMetric === "actual" ? "ยอดขายจริง" : "ยอดคาดการณ์"}
              </span>
            </div>
            <div className="h-[195px]">
              <SafeResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={revenueStream}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="shakuroBerryFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#D72F59" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#D72F59" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 5"
                    vertical={false}
                    stroke="var(--workspace-border)"
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--workspace-secondary)", fontSize: 11 }}
                  />
                  <YAxis
                    width={64}
                    tickFormatter={formatCurrency}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--workspace-secondary)", fontSize: 11 }}
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(value)}
                    contentStyle={{
                      background: "var(--workspace-surface)",
                      border: "1px solid var(--workspace-border)",
                      borderRadius: 14,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey={chartMetric === "actual" ? "actual" : "forecast"}
                    name={
                      chartMetric === "actual" ? "ยอดขายจริง" : "คาดการณ์"
                    }
                    stroke="#D72F59"
                    strokeWidth={2.5}
                    fill="url(#shakuroBerryFill)"
                    animationDuration={400}
                  />
                </AreaChart>
              </SafeResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Right: Daily Focus Follow-Up Workspace & Hot Deals */}
        <div className="xl:col-span-6 space-y-5">
          {/* Daily Tasks Panel */}
          <section className="porcelain-card overflow-hidden">
            <div className="px-6 pt-5 pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#71717A]">
                  DAILY FOCUS
                </p>
                <h2 className="text-lg font-bold text-[#141416] dark:text-white">
                  สิ่งที่ต้องทำต่อ
                </h2>
              </div>
              <button
                type="button"
                onClick={openTaskDialog}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#141416] text-white hover:bg-[#D72F59] text-xs font-semibold transition-colors"
              >
                <Plus size={14} />
                เพิ่มงาน
              </button>
            </div>

            <div className="px-6 pb-3 flex flex-wrap gap-1.5 border-b border-[#EAE6E1] dark:border-white/10">
              {[
                {
                  id: "today",
                  label: "วันนี้และงานค้าง",
                  count: dueTasks.length,
                },
                { id: "upcoming", label: "กำลังจะมาถึง" },
                { id: "done", label: "เสร็จแล้ว" },
              ].map((filter) => {
                const active = taskFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTaskFilter(filter.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-xs font-semibold transition-all inline-flex items-center gap-1.5",
                      active
                        ? "bg-[#D72F59] text-white"
                        : "bg-[#F4F2F0] dark:bg-white/10 text-[#71717A] hover:text-[#141416]",
                    )}
                  >
                    {filter.label}
                    {filter.count !== undefined && (
                      <span
                        className={cn(
                          "px-1.5 py-0.2 rounded-full text-[10px] font-bold",
                          active
                            ? "bg-white/25 text-white"
                            : "bg-white dark:bg-[#141416] text-[#141416] dark:text-white",
                        )}
                      >
                        {filter.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {activitiesQuery.isLoading ? (
              <p className="nova-empty">กำลังโหลดงาน</p>
            ) : activitiesQuery.isError ? (
              <div className="nova-empty">
                <p>โหลดรายการงานไม่สำเร็จ</p>
                <Button
                  variant="outline"
                  onClick={() => activitiesQuery.refetch()}
                >
                  ลองอีกครั้ง
                </Button>
              </div>
            ) : tasks.length === 0 ? (
              <div className="nova-empty">
                <CheckCircle2 size={30} className="text-[#D72F59]" />
                <h3>
                  {taskFilter === "done"
                    ? "ยังไม่มีงานที่ทำเสร็จ"
                    : "พร้อมสำหรับก้าวถัดไป"}
                </h3>
                <p>เพิ่มงานติดตามเพื่อให้โอกาสการขายเดินหน้าต่อ</p>
                <Button variant="outline" size="sm" onClick={openTaskDialog}>
                  เพิ่มงานติดตาม
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-[#EAE6E1] dark:divide-white/10">
                {tasks.slice(0, taskLimit).map((task) => (
                  <div
                    className="flex items-center gap-3 px-6 py-3.5 hover:bg-[#FAF9F8] dark:hover:bg-white/[0.02] transition-colors"
                    key={task.id}
                  >
                    <button
                      type="button"
                      className={cn(
                        "w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors",
                        task.completed_at
                          ? "bg-[#D72F59] border-[#D72F59] text-white"
                          : "border-[#D5CFC7] hover:border-[#D72F59] text-transparent",
                      )}
                      aria-label={
                        (task.completed_at ? "เปิดงานอีกครั้ง " : "ทำงานเสร็จ ") +
                        task.title
                      }
                      disabled={updateActivity.isPending}
                      onClick={() =>
                        guardAction(() =>
                          updateActivity.mutate({
                            id: task.id,
                            updates: {
                              completed_at: task.completed_at
                                ? null
                                : new Date().toISOString(),
                            },
                          }),
                        )
                      }
                    >
                      {task.completed_at && <Check size={13} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div
                        className={cn(
                          "text-sm font-medium text-[#141416] dark:text-white truncate",
                          task.completed_at && "line-through opacity-60",
                        )}
                      >
                        {task.title}
                      </div>
                      <p className="text-xs text-[#71717A] mt-0.5 truncate">
                        {dealMap.get(task.deal_id)?.company || "งานติดตามทั่วไป"}{" "}
                        · {formatThaiDate(task.scheduled_at)}
                      </p>
                    </div>
                    {dealMap.has(task.deal_id) && (
                      <button
                        type="button"
                        className="w-8 h-8 rounded-full hover:bg-[#FFF1F4] hover:text-[#D72F59] text-[#71717A] flex items-center justify-center shrink-0 transition-colors"
                        aria-label={"เปิดดีลของงาน " + task.title}
                        onClick={() => openDeal(dealMap.get(task.deal_id))}
                      >
                        <ArrowUpRight size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {tasks.length > taskLimit && (
              <div className="px-6 py-3 border-t border-[#EAE6E1] dark:border-white/10">
                <button
                  type="button"
                  className="text-xs font-semibold text-[#D72F59] hover:underline"
                  onClick={() => setTaskLimit((limit) => limit + 8)}
                >
                  แสดงอีก {Math.min(8, tasks.length - taskLimit)} งาน
                </button>
              </div>
            )}
          </section>

          {/* Hot Deals Panel */}
          <section className="porcelain-card overflow-hidden">
            <div className="px-6 pt-5 pb-3 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#71717A]">
                  OPPORTUNITIES
                </p>
                <h2 className="text-base font-bold text-[#141416] dark:text-white">
                  ดีลที่ควรโฟกัส
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate("/pipeline")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D72F59] hover:underline"
              >
                ดูทั้งหมด <ArrowRight size={14} />
              </button>
            </div>

            {!hotDeals.length ? (
              <div className="nova-empty">
                <Briefcase size={28} />
                <h3>เริ่มสร้างโอกาสการขาย</h3>
                <p>เพิ่มดีลแรกเพื่อเริ่มติดตามมูลค่าและความคืบหน้า</p>
                <Button onClick={() => navigate("/pipeline")}>
                  ไปที่ Pipeline
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-[#EAE6E1] dark:divide-white/10">
                {hotDeals.slice(0, 4).map((deal) => (
                  <div
                    key={deal.id}
                    className="px-6 py-3 flex items-center justify-between gap-3 hover:bg-[#FAF9F8] dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => openDeal(deal)}
                      className="min-w-0 text-left flex-1 group"
                    >
                      <div className="text-sm font-semibold text-[#141416] dark:text-white group-hover:text-[#D72F59] truncate">
                        {deal.title || deal.company || "ไม่ระบุชื่อดีล"}
                      </div>
                      <div className="text-xs text-[#71717A] truncate">
                        {deal.company}
                      </div>
                    </button>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F4F2F0] dark:bg-white/10 text-[11px] font-medium text-[#71717A] shrink-0">
                      {STAGE_LABELS[deal.stage] || deal.stage}
                    </span>
                    <span className="text-sm font-bold text-[#141416] dark:text-white shrink-0">
                      {formatCurrency(deal.value)}
                    </span>
                    <button
                      type="button"
                      aria-label={"เปิดดีล " + deal.title}
                      onClick={() => openDeal(deal)}
                      className="w-8 h-8 rounded-full hover:bg-[#FFF1F4] hover:text-[#D72F59] text-[#71717A] flex items-center justify-center shrink-0 transition-colors"
                    >
                      <ArrowUpRight size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Workspace Links */}
            <div className="grid grid-cols-3 divide-x divide-[#EAE6E1] dark:divide-white/10 border-t border-[#EAE6E1] dark:border-white/10 bg-[#FAF9F8] dark:bg-white/[0.02]">
              {[
                { label: "ลูกค้า", path: "/customers", icon: Users },
                { label: "วิเคราะห์", path: "/analytics", icon: TrendingUp },
                { label: "เป้าหมายทีม", path: "/settings", icon: Target },
              ].map(({ label, path, icon: Icon }) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => navigate(path)}
                  className="py-3 px-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#71717A] hover:text-[#D72F59] transition-colors"
                >
                  <Icon size={14} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </section>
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
    </div>
  );
}
