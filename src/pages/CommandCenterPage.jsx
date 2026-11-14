import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  Sparkles,
  TrendingUp,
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

const REP_SWATCHES = ["#141416", "#D72F59", "#3F3F46", "#FB7191", "#78716C"];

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

  const { setPendingOpenDeal, openPaywall, monthlyTarget } = useAppStore();
  const { shouldBlockBasic, isGuestAccount } = useSubscription();
  const addActivity = useAddActivity();
  const updateActivity = useUpdateActivity();

  const [scope, setScope] = useState("team");
  const [selectedRepId, setSelectedRepId] = useState("");
  const [insightTab, setInsightTab] = useState("trend");
  const [chartMetric, setChartMetric] = useState("actual");
  const [expandedRepId, setExpandedRepId] = useState(null);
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

  const effectiveTeamTarget = selectedMember && scope === "team"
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
          memberGoal > 0
            ? Math.min(100, Math.round((wonMonthValue / memberGoal) * 100))
            : 0;

        return {
          ...member,
          wonMonthValue,
          wonTotalValue,
          wonMonthCount: wonThisMonth.length,
          activeCount: activeMember.length,
          pipelineValue,
          totalDeals: memberDeals.length,
          winRate,
          goalPct,
          swatch: REP_SWATCHES[idx % REP_SWATCHES.length],
        };
      })
      .sort(
        (a, b) =>
          b.wonMonthValue - a.wonMonthValue || b.pipelineValue - a.pipelineValue,
      );
  }, [team, deals, now]);

  const bestDeal = useMemo(() => {
    const active = visibleDeals.filter((d) => d.stage !== "lost");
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
      heightPct: Math.max(18, Math.round(((item.count || 0) / maxCount) * 100)),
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
  const growthPct = stats?.growthPercent;
  const achievementPct = Math.round(stats?.achievementPercent || 0);

  return (
    <div className="space-y-6 pb-10">
      {/* ─── BAND 1: CLEAN HEADER & PRIMARY CONTROLS ─── */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#141416] dark:text-white">
            สวัสดี{profile?.full_name ? `, ${profile.full_name}` : ""}
            <span className="text-[#D72F59]">.</span>
          </h1>
          <p className="text-sm text-[#71717A] mt-0.5">
            {new Date(now).toLocaleDateString("th-TH", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {scope === "team" && team.length > 1 && (
            <select
              aria-label="กรองตามพนักงานขาย"
              value={selectedRepId}
              onChange={(e) => setSelectedRepId(e.target.value)}
              className="h-9 pl-3.5 pr-8 rounded-full border border-[#EAE6E1] dark:border-white/10 bg-white dark:bg-[#17171C] text-xs font-semibold text-[#141416] dark:text-white outline-none focus:border-[#D72F59] cursor-pointer"
            >
              <option value="">ทุกคนในทีม</option>
              {team.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          )}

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
      </header>

      {/* ─── BAND 2: CALM 3-CARD OVERVIEW ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Card 1 (6 cols): Revenue Hero */}
        <section className="lg:col-span-6 porcelain-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#71717A]">
                ยอดขายเดือนนี้{" "}
                {selectedMember && scope === "team"
                  ? `· ${selectedMember.name}`
                  : ""}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FFF1F4] dark:bg-[#D72F59]/20 text-[#D72F59] text-[11px] font-bold">
                {growthPct !== null && growthPct !== undefined
                  ? `${growthPct >= 0 ? "+" : ""}${growthPct}% จากเดือนก่อน`
                  : goal > 0
                    ? `${achievementPct}% ของเป้า`
                    : `${stats?.wonThisWeek || 0} ปิดสัปดาห์นี้`}
              </span>
            </div>

            <div className="text-[36px] sm:text-[42px] font-extrabold tracking-[-0.04em] leading-tight text-[#141416] dark:text-white mt-3">
              {formatCurrency(stats?.totalWonValue || 0)}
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
                  width: `${Math.min(100, Math.max(goal > 0 ? 4 : 0, achievementPct))}%`,
                }}
              />
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => navigate("/sales")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D72F59] hover:underline"
              >
                ดูรายงานยอดขาย <ArrowUpRight size={14} />
              </button>
            </div>
          </div>
        </section>

        {/* Card 2 (3 cols): Pipeline & Win Rate */}
        <section className="lg:col-span-3 porcelain-card p-6 flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-[#71717A]">
              Pipeline เปิดอยู่
            </span>
            <div className="text-2xl font-extrabold text-[#141416] dark:text-white tracking-tight mt-2">
              {formatCurrency(stats?.totalPipelineValue || 0)}
            </div>
            <p className="text-xs text-[#71717A] mt-1">
              {stats?.activeCount || 0} ดีลที่กำลังติดตาม
            </p>
          </div>

          <div className="pt-4 mt-4 border-t border-[#EAE6E1] dark:border-white/10 flex items-end justify-between">
            <div>
              <span className="text-xs font-semibold text-[#71717A]">
                อัตราปิดสำเร็จ
              </span>
              <div className="text-2xl font-extrabold text-[#D72F59] mt-0.5">
                {stats?.winRate || 0}%
              </div>
            </div>
            <span className="text-[11px] font-medium text-[#71717A] pb-1">
              {stats?.avgDaysToClose !== null &&
              stats?.avgDaysToClose !== undefined
                ? `เฉลี่ย ${stats.avgDaysToClose} วัน`
                : `${dueTasks.length} งานวันนี้`}
            </span>
          </div>
        </section>

        {/* Card 3 (3 cols): Jet-Black Best Deal Signature Card */}
        <section className="lg:col-span-3 shakuro-dark-card rounded-[22px] p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">
              Best deal
            </span>
            <span className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-[#FB7191]">
              <Sparkles size={13} />
            </span>
          </div>

          <div className="my-3">
            <div className="text-2xl font-extrabold text-white tracking-tight">
              {formatCurrency(bestDeal?.value || 0)}
            </div>
            <p className="text-xs text-zinc-400 mt-1 truncate">
              {bestDeal
                ? STAGE_LABELS[bestDeal.stage] || bestDeal.stage
                : "ยังไม่มีดีล"}
            </p>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-200 truncate">
              {bestDeal?.company || bestDeal?.title || "เพิ่มดีลแรก"}
            </span>
            <button
              type="button"
              onClick={() =>
                bestDeal ? openDeal(bestDeal) : navigate("/pipeline")
              }
              aria-label="เปิดดีลนี้"
              className="w-8 h-8 rounded-full bg-white text-[#141416] hover:bg-[#D72F59] hover:text-white transition-colors flex items-center justify-center shrink-0"
            >
              <ArrowUpRight size={15} />
            </button>
          </div>
        </section>
      </div>

      {/* ─── BAND 3: DAILY WORK (TASKS & FOCUS DEALS) ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Daily Focus Tasks (6 cols) */}
        <section className="lg:col-span-6 porcelain-card overflow-hidden">
          <div className="px-6 pt-5 pb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#141416] dark:text-white">
              สิ่งที่ต้องทำต่อ
            </h2>
            <button
              type="button"
              onClick={openTaskDialog}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#141416] text-white hover:bg-[#D72F59] text-xs font-semibold transition-colors"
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
                    "px-3 py-1 rounded-full text-xs font-semibold transition-all inline-flex items-center gap-1.5",
                    active
                      ? "bg-[#D72F59] text-white"
                      : "bg-[#F4F2F0] dark:bg-white/10 text-[#71717A] hover:text-[#141416]",
                  )}
                >
                  {filter.label}
                  {filter.count !== undefined && (
                    <span
                      className={cn(
                        "px-1.5 rounded-full text-[10px] font-bold",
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
            <div className="nova-empty py-10">
              <CheckCircle2 size={28} className="text-[#D72F59]" />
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
                      {dealMap.get(task.deal_id)?.company || "งานติดตามทั่วไป"} ·{" "}
                      {formatThaiDate(task.scheduled_at)}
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
                onClick={() => setTaskLimit((limit) => limit + 6)}
              >
                แสดงอีก {Math.min(6, tasks.length - taskLimit)} งาน
              </button>
            </div>
          )}
        </section>

        {/* Focus Deals (6 cols) */}
        <section className="lg:col-span-6 porcelain-card overflow-hidden">
          <div className="px-6 pt-5 pb-3.5 flex items-center justify-between border-b border-[#EAE6E1] dark:border-white/10">
            <h2 className="text-base font-bold text-[#141416] dark:text-white">
              ดีลที่ควรโฟกัส
            </h2>
            <button
              type="button"
              onClick={() => navigate("/pipeline")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D72F59] hover:underline"
            >
              เปิด Pipeline <ArrowRight size={14} />
            </button>
          </div>

          {!hotDeals.length ? (
            <div className="nova-empty py-10">
              <Briefcase size={28} />
              <h3>เริ่มสร้างโอกาสการขาย</h3>
              <p>เพิ่มดีลแรกเพื่อเริ่มติดตามมูลค่าและความคืบหน้า</p>
              <Button onClick={() => navigate("/pipeline")}>
                ไปที่ Pipeline
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[#EAE6E1] dark:divide-white/10">
              {hotDeals.slice(0, 5).map((deal) => (
                <div
                  key={deal.id}
                  onClick={() => openDeal(deal)}
                  className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF9F8] dark:hover:bg-white/[0.02] transition-colors cursor-pointer group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#141416] dark:text-white group-hover:text-[#D72F59] truncate transition-colors">
                      {deal.title || deal.company || "ไม่ระบุชื่อดีล"}
                    </div>
                    <div className="text-xs text-[#71717A] truncate mt-0.5">
                      {deal.company}
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F4F2F0] dark:bg-white/10 text-[11px] font-medium text-[#71717A] shrink-0">
                    {STAGE_LABELS[deal.stage] || deal.stage}
                  </span>
                  <span className="text-sm font-bold text-[#141416] dark:text-white shrink-0">
                    {formatCurrency(deal.value)}
                  </span>
                  <ArrowUpRight
                    size={16}
                    className="text-[#71717A] group-hover:text-[#D72F59] shrink-0 transition-colors"
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ─── BAND 4: SINGLE CLEAN TABBED ANALYTICS CARD ─── */}
      <section className="porcelain-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp size={18} className="text-[#D72F59]" />
            <h2 className="text-base font-bold text-[#141416] dark:text-white">
              วิเคราะห์ยอดขายและทีม
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center p-1 rounded-full bg-[#F4F2F0] dark:bg-[#1F1F26] border border-[#EAE6E1] dark:border-white/10">
              {[
                { id: "trend", label: "แนวโน้ม 6 เดือน" },
                { id: "team", label: "ผลงานทีม" },
                { id: "stages", label: "ขั้น Pipeline" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInsightTab(tab.id)}
                  className={cn(
                    "px-3 py-1 rounded-full text-xs font-semibold transition-all",
                    insightTab === tab.id
                      ? "bg-[#141416] text-white dark:bg-white dark:text-[#141416]"
                      : "text-[#71717A] hover:text-[#141416]",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => navigate("/analytics")}
              className="px-3.5 py-1.5 rounded-full border border-[#EAE6E1] dark:border-white/10 text-xs font-semibold text-[#141416] dark:text-zinc-200 hover:border-[#D72F59] hover:text-[#D72F59] transition-colors"
            >
              รายงานฉบับเต็ม ↗
            </button>
          </div>
        </div>

        {/* Tab 1: 6-Month Revenue / Forecast Trend */}
        {insightTab === "trend" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-4 shakuro-berry-card rounded-[22px] p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                    {chartMetric === "actual"
                      ? "ACTUAL REVENUE"
                      : "COMMIT FORECAST"}
                  </span>
                  <div className="inline-flex rounded-full bg-black/20 p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setChartMetric("actual")}
                      className={cn(
                        "px-2.5 py-0.5 rounded-full font-semibold transition-colors",
                        chartMetric === "actual"
                          ? "bg-white text-[#D72F59]"
                          : "text-white/80 hover:text-white",
                      )}
                    >
                      จริง
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMetric("forecast")}
                      className={cn(
                        "px-2.5 py-0.5 rounded-full font-semibold transition-colors",
                        chartMetric === "forecast"
                          ? "bg-white text-[#D72F59]"
                          : "text-white/80 hover:text-white",
                      )}
                    >
                      คาดการณ์
                    </button>
                  </div>
                </div>

                <div className="text-3xl font-extrabold text-white mt-3 tracking-tight">
                  {formatCurrency(
                    chartMetric === "actual"
                      ? stats?.totalWonValue || 0
                      : stats?.commitValue || 0,
                  )}
                </div>
                <p className="text-xs text-white/80 mt-1">
                  {chartMetric === "actual"
                    ? "ยอดขายที่ปิดได้เดือนนี้"
                    : "ดีลโอกาส >= 70% (ถ่วงน้ำหนัก)"}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-white/20 flex items-center justify-between text-xs">
                <span className="text-white/80">Best Case ทั้งหมด</span>
                <span className="font-bold">
                  {formatCurrency(stats?.bestCaseValue || 0)}
                </span>
              </div>
            </div>

            <div className="lg:col-span-8 h-[230px]">
              <SafeResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={revenueStream}
                  margin={{ top: 10, right: 14, left: 0, bottom: 0 }}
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
                    tick={{ fill: "var(--workspace-secondary)", fontSize: 12 }}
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
                    name={chartMetric === "actual" ? "ยอดขายจริง" : "คาดการณ์"}
                    stroke="#D72F59"
                    strokeWidth={2.5}
                    fill="url(#shakuroBerryFill)"
                    animationDuration={400}
                  />
                </AreaChart>
              </SafeResponsiveContainer>
            </div>
          </div>
        )}

        {/* Tab 2: Clean Team Leaderboard + Click-to-Expand Rose Drawer */}
        {insightTab === "team" &&
          (repLeaderboard.length === 0 ? (
            <div className="nova-empty py-8">
              <Users size={26} />
              <h3>ยังไม่มีข้อมูลสมาชิกทีม</h3>
              <Button variant="outline" onClick={() => navigate("/settings")}>
                ไปหน้าตั้งค่าทีม
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {repLeaderboard.map((rep) => {
                const isExpanded = expandedRepId === rep.id;
                return (
                  <div
                    key={rep.id}
                    className={cn(
                      "rounded-2xl border transition-all overflow-hidden",
                      isExpanded
                        ? "border-[#FAD2DC] dark:border-[#D72F59]/40"
                        : "border-[#EAE6E1] dark:border-white/10",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedRepId((prev) =>
                          prev === rep.id ? null : rep.id,
                        )
                      }
                      className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#FAF9F8] dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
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
                          <div className="text-xs text-[#71717A] truncate">
                            {rep.wonMonthCount} ปิดเดือนนี้ · {rep.activeCount}{" "}
                            กำลังติดตาม
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-[#141416] dark:text-white">
                          {formatCurrency(rep.wonMonthValue)}
                        </span>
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

                    {isExpanded && (
                      <div className="shakuro-rose-drawer p-4 border-t border-[#FAD2DC]/70 dark:border-[#D72F59]/30 grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="rounded-xl bg-white/90 dark:bg-black/30 p-3">
                          <span className="text-[11px] text-[#71717A]">
                            ปิดสำเร็จสะสม
                          </span>
                          <div className="text-base font-bold text-[#141416] dark:text-white mt-0.5">
                            {formatCurrency(rep.wonTotalValue)}
                          </div>
                        </div>
                        <div className="rounded-xl bg-white/90 dark:bg-black/30 p-3">
                          <span className="text-[11px] text-[#71717A]">
                            Pipeline ที่ดูแล
                          </span>
                          <div className="text-base font-bold text-[#141416] dark:text-white mt-0.5">
                            {formatCurrency(rep.pipelineValue)}
                          </div>
                        </div>
                        <div className="rounded-xl bg-white/90 dark:bg-black/30 p-3">
                          <div className="flex justify-between text-[11px] text-[#71717A]">
                            <span>เป้าหมายรายเดือน</span>
                            <span className="font-bold text-[#D72F59]">
                              {rep.goalPct}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#F4F2F0] dark:bg-white/10 mt-2 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#D72F59]"
                              style={{ width: `${Math.max(4, rep.goalPct)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}

        {/* Tab 3: Clean Pipeline Stage Distribution */}
        {insightTab === "stages" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-6 space-y-2.5">
              {stageCapsuleData.map((stage, idx) => (
                <div
                  key={stage.stage}
                  className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[#FAF9F8] dark:bg-white/[0.03] border border-[#EAE6E1]/70 dark:border-white/5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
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
                    <span className="text-sm font-semibold text-[#141416] dark:text-white">
                      {stage.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#141416] dark:text-white">
                      {formatCurrency(stage.value)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#EFECE8] dark:bg-white/10 text-[11px] font-semibold text-[#71717A]">
                      {stage.sharePct}%
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-6 grid grid-cols-4 gap-3 items-end h-[190px] pt-4 px-2">
              {stageCapsuleData.map((stage, idx) => (
                <div
                  key={stage.stage}
                  className="flex flex-col items-center gap-2 h-full justify-end"
                >
                  <div className="w-full max-w-[60px] h-[140px] rounded-2xl diagonal-hatch border border-[#EAE6E1] dark:border-white/10 flex items-end p-1 overflow-hidden">
                    <div
                      className={cn(
                        "w-full rounded-xl transition-all duration-500 flex items-start justify-center pt-1.5",
                        idx % 2 === 0
                          ? "bg-[#141416] text-white dark:bg-white dark:text-[#141416]"
                          : "bg-[#D72F59] text-white",
                      )}
                      style={{ height: `${stage.heightPct}%` }}
                    >
                      <span className="text-[11px] font-bold">
                        {stage.count}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[#71717A] truncate max-w-full">
                    {stage.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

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
