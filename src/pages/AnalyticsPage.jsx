import { useMemo, useState, useEffect, useRef } from "react";
import { useDeals } from "../hooks/useDeals";

import { useTeam } from "../hooks/useTeam";
import { useAuth } from "../hooks/useAuth";
import { useMyProfile } from "../hooks/useUserProfiles";
import { useCustomers } from "../hooks/useCustomers";
import { Card } from "../components/ui/Card";
import PageHeader from "../components/layout/PageHeader";
import { motion, animate, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { cn } from "../lib/utils";
import { formatCurrency } from "../lib/formatters";
import { STAGE_COLORS, STAGE_LABELS } from "../lib/constants";
import {
  buildPipelineIntelligence,
  DEFAULT_STAGE_PROBABILITY,
} from "../utils/salesIntelligence";
import { buildCustomerHealth } from "../utils/customerIntelligence";
import {
  calculateForecastAccuracy,
  getLostReasonBreakdown,
} from "../utils/forecastAccuracy";
import DateRangePicker from "../components/ui/DateRangePicker";
import RepDrilldown from "../components/analytics/RepDrilldown";
import { callGeminiAPI } from "../services/ai";
import { calculateRollingWinRate } from "../utils/salesIntelligence";
import CustomTooltip from "../components/ui/CustomTooltip";
import SafeResponsiveContainer from "../components/charts/SafeResponsiveContainer";
import {
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  ComposedChart,
  Line,
  BarChart,
} from "recharts";
import {
  Target,
  Loader2,
  Activity,
  ArrowRight,
  DollarSign,
  ShieldCheck,
  ThumbsUp,
  ThumbsDown,
  AlertCircle,
  Trophy,
  Clock,
  Sparkles,
  TrendingUp,
  Sliders,
  Info,
  Briefcase,
  Download,
} from "lucide-react";

// --- Premium Typewriter Effect Component ---
function TypewriterEffect({ text, speed = 18 }) {
  const [displayed, setDisplayed] = useState("");
  const indexRef = useRef(0);
  const rafRef = useRef(null);
  const lastTimeRef = useRef(0);

  useEffect(() => {
    indexRef.current = 0;
    setDisplayed("");
    lastTimeRef.current = 0;

    const tick = (timestamp) => {
      if (timestamp - lastTimeRef.current >= speed) {
        lastTimeRef.current = timestamp;
        if (indexRef.current < text.length) {
          setDisplayed(text.slice(0, indexRef.current + 1));
          indexRef.current++;
        }
      }
      if (indexRef.current < text.length) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [text, speed]);

  return (
    <span>
      {displayed}
      <span className="animate-pulse inline-block w-0.5 h-4 bg-current ml-0.5 align-middle">
        &nbsp;
      </span>
    </span>
  );
}

// --- Premium Animated Number Component ---
function AnimatedNumber({ value, formatter, duration = 0.35 }) {
  const ref = useRef(null);

  useEffect(() => {
    const numericValue =
      typeof value === "number"
        ? value
        : parseFloat(value?.toString().replace(/[^0-9.-]+/g, "") || 0);
    if (isNaN(numericValue)) return;

    const controls = animate(0, numericValue, {
      duration,
      ease: [0.19, 1, 0.22, 1], // Apple-like ease-out
      onUpdate(val) {
        if (ref.current) {
          ref.current.textContent = formatter
            ? formatter(val)
            : Math.round(val).toLocaleString();
        }
      },
    });
    return () => controls.stop();
  }, [value, duration, formatter]);

  return <span ref={ref}>{formatter ? formatter(0) : 0}</span>;
}

// --- Premium 2026 KPI Metric Card ---
const MetricCard = ({
  title,
  value,
  numericValue,
  formatter,
  subValue,
  icon: Icon,
  trend,
  delay = 0,
}) => {
  const safeTrend =
    Number.isFinite(Number(trend)) && trend !== null && trend !== undefined
      ? Number(trend)
      : null;
  return (
    <motion.section
      className="nova-report-metric"
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(delay, 0.15) }}
    >
      <div>
        <span>{title}</span>
        <Icon size={17} />
      </div>
      <strong>
        {numericValue === null
          ? "—"
          : numericValue !== undefined
            ? Number.isFinite(Number(numericValue))
              ? formatter
                ? formatter(numericValue)
                : Number(numericValue).toLocaleString("th-TH")
              : "—"
            : (value ?? "—")}
      </strong>
      <p>{subValue}</p>
      {safeTrend !== null && (
        <span
          className={cn("nova-metric-trend", safeTrend < 0 && "is-negative")}
        >
          {safeTrend > 0 ? "+" : ""}
          {safeTrend.toFixed(1)}% เทียบช่วงก่อน
        </span>
      )}
    </motion.section>
  );
};

const FUNNEL_STAGES = ["lead", "contact", "proposal", "negotiation", "won"];

export default function AnalyticsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: myProfile } = useMyProfile(user?.id);
  const { data: allDeals, isLoading: dealsLoading } = useDeals();

  const { data: teamMembers, isLoading: teamLoading } = useTeam();
  const { data: customers = [] } = useCustomers();

  const [timeRange, setTimeRange] = useState("6m");
  const [dateRange, setDateRange] = useState("all");
  const [customDateFrom, setCustomDateFrom] = useState("");
  const [customDateTo, setCustomDateTo] = useState("");
  const [selectedRep, setSelectedRep] = useState(null);
  const [aiConsultantText, setAiConsultantText] = useState(null);
  const [aiConsultantLoading, setAiConsultantLoading] = useState(false);

  const deals = useMemo(() => {
    if (!allDeals) return null;
    if (dateRange === "all") return allDeals;
    const now = new Date();
    let startDate = new Date();
    if (dateRange === "7days") {
      startDate.setDate(now.getDate() - 7);
    } else if (dateRange === "30days") {
      startDate.setDate(now.getDate() - 30);
    } else if (dateRange === "thisMonth") {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (dateRange === "thisYear") {
      startDate = new Date(now.getFullYear(), 0, 1);
    } else if (dateRange === "3months") {
      startDate.setMonth(now.getMonth() - 3);
    } else if (dateRange === "6months") {
      startDate.setMonth(now.getMonth() - 6);
    } else if (dateRange === "custom" && customDateFrom && customDateTo) {
      return allDeals.filter((deal) => {
        const dateToCheck = ["won", "lost"].includes(deal.stage)
          ? new Date(
              deal.actual_close_date || deal.updated_at || deal.created_at,
            )
          : new Date(deal.created_at);
        return (
          dateToCheck >= new Date(customDateFrom + "T00:00:00") &&
          dateToCheck <= new Date(customDateTo + "T23:59:59.999")
        );
      });
    }

    return allDeals.filter((deal) => {
      const dateToCheck = ["won", "lost"].includes(deal.stage)
        ? new Date(deal.actual_close_date || deal.updated_at || deal.created_at)
        : new Date(deal.created_at);
      return dateToCheck >= startDate;
    });
  }, [allDeals, dateRange, customDateFrom, customDateTo]);

  const [activeTab, setActiveTab] = useState("overview"); // overview, funnel, performance, segments
  const [selectedPrompt, setSelectedPrompt] = useState(null); // high-risk, quota, bottleneck

  // Simulator States
  const [simWinRate, setSimWinRate] = useState(40);
  const [simAvgValue, setSimAvgValue] = useState(200000);
  const [simLeads, setSimLeads] = useState(20);

  const hasPersonalTarget = myProfile?.personal_target > 0;
  const monthlyTarget = hasPersonalTarget ? myProfile.personal_target : 0;

  const rollingWinRate12m = calculateRollingWinRate(allDeals || [], 12);

  const analytics = useMemo(() => {
    if (!deals) return null;

    const today = new Date();
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    const monthsBack = timeRange === "3m" ? 2 : timeRange === "6m" ? 5 : 11;
    const intelligence = buildPipelineIntelligence(deals, {
      monthlyGoal: monthlyTarget,
      now: today,
    });
    const forecastAccuracyData = calculateForecastAccuracy(
      deals,
      monthsBack + 1,
    );
    const accuracyBreakdown = getLostReasonBreakdown(deals);

    // Customer Segment Enriched Stats
    const customerHealth = buildCustomerHealth(customers, deals, {
      now: today,
    });

    // Grouping by Industry
    const industryMap = {};
    customerHealth.forEach((c) => {
      const ind = c.industry || "ไม่ระบุ";
      if (!industryMap[ind]) {
        industryMap[ind] = { name: ind, revenue: 0, count: 0 };
      }
      industryMap[ind].revenue += c.dealStats.wonValue || 0;
      industryMap[ind].count += c.dealStats.total || 0;
    });
    const industryData = Object.values(industryMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Grouping by Tier
    const tierMap = {
      Platinum: { name: "Platinum", revenue: 0, pipeline: 0 },
      Gold: { name: "Gold", revenue: 0, pipeline: 0 },
      Silver: { name: "Silver", revenue: 0, pipeline: 0 },
    };
    customerHealth.forEach((c) => {
      const tier = c.tier || "Silver";
      if (!tierMap[tier]) {
        tierMap[tier] = { name: tier, revenue: 0, pipeline: 0 };
      }
      tierMap[tier].revenue += c.dealStats.wonValue || 0;
      tierMap[tier].pipeline += c.dealStats.activeValue || 0;
    });
    const tierData = Object.values(tierMap);

    // Grouping by Customer Grade
    const gradeMap = {
      A: { name: "เกรด A — VIP", value: 0, color: "#3b82f6" },
      B: { name: "เกรด B — เติบโต", value: 0, color: "#10b981" },
      C: { name: "เกรด C — ทั่วไป", value: 0, color: "#f59e0b" },
      D: { name: "เกรด D — เฝ้าระวัง", value: 0, color: "#ef4444" },
    };
    customerHealth.forEach((c) => {
      const grade = c.grade || "C";
      if (gradeMap[grade]) {
        gradeMap[grade].value += c.dealStats.wonValue || 0;
      }
    });
    const gradeData = Object.values(gradeMap).filter((g) => g.value > 0);

    // Revenue Stream
    const revenueStream = [];
    for (let i = monthsBack; i >= 0; i--) {
      const d = new Date(currentYear, currentMonth - i, 1);
      revenueStream.push({
        name: d.toLocaleDateString("th-TH", { month: "short" }),
        month: d.getMonth(),
        year: d.getFullYear(),
        actual: 0,
        unweighted: 0,
        weighted: 0,
        target: monthlyTarget,
      });
    }

    deals.forEach((deal) => {
      const dealDate = new Date(
        deal.stage === "won"
          ? deal.actual_close_date || deal.updated_at || deal.created_at
          : deal.created_at,
      );
      const mIdx = revenueStream.findIndex(
        (m) =>
          m.month === dealDate.getMonth() && m.year === dealDate.getFullYear(),
      );
      if (mIdx !== -1) {
        if (deal.stage === "won") {
          revenueStream[mIdx].actual += Number(deal.value || 0);
        } else if (deal.stage !== "lost") {
          const value = Number(deal.value || 0);
          const probability = Number.isFinite(Number(deal.probability))
            ? Number(deal.probability)
            : DEFAULT_STAGE_PROBABILITY[deal.stage] || 0;
          revenueStream[mIdx].unweighted += value;
          revenueStream[mIdx].weighted += Math.round(
            value * (probability / 100),
          );
        }
      }
    });

    const currentMonthActual =
      revenueStream[revenueStream.length - 1]?.actual || 0;
    const prevMonthActual =
      revenueStream[revenueStream.length - 2]?.actual || 0;
    const growth =
      prevMonthActual > 0
        ? Math.round(
            ((currentMonthActual - prevMonthActual) / prevMonthActual) * 100,
          )
        : null;

    // สัดส่วนขั้นตอนดีล
    const stageData = [];
    const stageOrder = [
      "lead",
      "contact",
      "proposal",
      "negotiation",
      "won",
      "lost",
    ];
    stageOrder.forEach((stage) => {
      const stageDeals = deals.filter((d) => d.stage === stage);
      stageData.push({
        name: STAGE_LABELS[stage] || stage,
        value: stageDeals.length,
        totalValue: stageDeals.reduce(
          (sum, d) => sum + Number(d.value || 0),
          0,
        ),
        color: STAGE_COLORS[stage],
      });
    });

    // Pipeline Analytics
    const activeDeals = deals.filter((d) => !["won", "lost"].includes(d.stage));
    const totalPipeline = activeDeals.reduce(
      (sum, d) => sum + Number(d.value || 0),
      0,
    );
    const wonDeals = deals.filter((d) => d.stage === "won");
    const lostDeals = deals.filter((d) => d.stage === "lost");
    const winRate =
      wonDeals.length + lostDeals.length > 0
        ? Math.round(
            (wonDeals.length / (wonDeals.length + lostDeals.length)) * 100,
          )
        : null;

    const avgDealValue =
      wonDeals.length > 0
        ? Math.round(
            wonDeals.reduce((s, d) => s + Number(d.value || 0), 0) /
              wonDeals.length,
          )
        : 0;
    const closeDurations = wonDeals
      .map((deal) => {
        const created = new Date(deal.created_at).getTime();
        const closed = new Date(
          deal.actual_close_date || deal.updated_at || deal.created_at,
        ).getTime();
        return Number.isFinite(created) && Number.isFinite(closed)
          ? Math.max(0, (closed - created) / 86400000)
          : null;
      })
      .filter((duration) => duration !== null);
    const avgDaysToClose = closeDurations.length
      ? Math.round(
          closeDurations.reduce((sum, duration) => sum + duration, 0) /
            closeDurations.length,
        )
      : null;

    // Conversion Funnel
    const stageCounts = {};
    FUNNEL_STAGES.forEach((s) => {
      stageCounts[s] = deals.filter((d) => d.stage === s).length;
    });

    const cumulativeEntered = {};
    let running = 0;
    for (let i = FUNNEL_STAGES.length - 1; i >= 0; i--) {
      running += stageCounts[FUNNEL_STAGES[i]];
      cumulativeEntered[FUNNEL_STAGES[i]] = running;
    }

    const funnelData = FUNNEL_STAGES.map((stage, i) => {
      const entered = cumulativeEntered[stage] || 0;
      const prevEntered =
        i === 0 ? entered : cumulativeEntered[FUNNEL_STAGES[i - 1]] || 1;
      const conversionRate =
        i === 0
          ? 100
          : prevEntered > 0
            ? Math.round((entered / prevEntered) * 100)
            : 0;
      const stageValue = deals
        .filter((d) => d.stage === stage)
        .reduce((s, d) => s + Number(d.value || 0), 0);
      return {
        stage,
        label: STAGE_LABELS[stage],
        count: stageCounts[stage],
        entered,
        value: stageValue,
        conversionRate,
        color: STAGE_COLORS[stage],
        widthPct:
          entered > 0
            ? Math.round(
                (entered / (cumulativeEntered[FUNNEL_STAGES[0]] || 1)) * 100,
              )
            : 0,
      };
    });

    // Deal Velocity
    const velocityData = ["lead", "contact", "proposal", "negotiation"].map(
      (stage) => {
        const stageDeals = deals.filter((d) => d.stage === stage);
        const avgDays =
          stageDeals.length > 0
            ? Math.round(
                stageDeals.reduce((s, d) => {
                  const ref = new Date(
                    d.last_activity || d.updated_at || d.created_at,
                  );
                  return (
                    s + Math.max(0, (Date.now() - ref.getTime()) / 86400000)
                  );
                }, 0) / stageDeals.length,
              )
            : 0;
        return {
          name: STAGE_LABELS[stage],
          days: avgDays,
          count: stageDeals.length,
          color: STAGE_COLORS[stage],
        };
      },
    );

    // Win/Loss reasons
    const reasonCount = (list, getter) => {
      const map = new Map();
      list.forEach((d) => {
        const raw = getter(d);
        if (!raw) return;
        const key = String(raw).trim().toLowerCase();
        if (!key || key.length < 3) return;
        const entry = map.get(key) || {
          reason: String(raw).trim(),
          count: 0,
          totalValue: 0,
        };
        entry.count += 1;
        entry.totalValue += Number(d.value) || 0;
        map.set(key, entry);
      });
      return Array.from(map.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
    };

    const lostReasons = reasonCount(
      lostDeals,
      (d) => d.lost_reason || d.metadata?.close_reason,
    );
    const wonReasons = reasonCount(
      wonDeals,
      (d) => d.metadata?.win_reason || d.metadata?.close_reason,
    );

    // Team Leaderboard
    const teamLeaderboard = (teamMembers || [])
      .map((m) => {
        const memberDeals = deals.filter((d) => d.assigned_to === m.id);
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
        const wonThisMonthValue = wonThisMonth.reduce(
          (s, d) => s + Number(d.value || 0),
          0,
        );
        const wonAllTimeValue = wonMember.reduce(
          (s, d) => s + Number(d.value || 0),
          0,
        );
        const memberWinRate =
          wonMember.length + lostMember.length > 0
            ? Math.round(
                (wonMember.length / (wonMember.length + lostMember.length)) *
                  100,
              )
            : 0;
        const goalAchievement =
          m.goal > 0
            ? Math.min(100, Math.round((wonThisMonthValue / m.goal) * 100))
            : 0;
        return {
          ...m,
          wonThisMonthValue,
          wonAllTimeValue,
          wonThisMonthCount: wonThisMonth.length,
          wonAllTimeCount: wonMember.length,
          activeCount: activeMember.length,
          activePipelineValue: activeMember.reduce(
            (s, d) => s + Number(d.value || 0),
            0,
          ),
          winRate: memberWinRate,
          goalAchievement,
        };
      })
      .sort((a, b) => b.wonThisMonthValue - a.wonThisMonthValue);

    const revenueByMember = revenueStream.map((month) => {
      const entry = { name: month.name };
      (teamMembers || []).forEach((m) => {
        entry[m.name] = deals
          .filter((d) => d.stage === "won" && d.assigned_to === m.id)
          .filter((d) => {
            const dt = new Date(
              d.actual_close_date || d.updated_at || d.created_at,
            );
            return (
              dt.getMonth() === month.month && dt.getFullYear() === month.year
            );
          })
          .reduce((s, d) => s + Number(d.value || 0), 0);
      });
      return entry;
    });

    return {
      revenueStream,
      stageData,
      totalPipeline,
      currentMonthActual,
      growth,
      winRate,
      wonCount: wonDeals.length,
      lostCount: lostDeals.length,
      activeCount: activeDeals.length,
      avgDealValue,
      avgDaysToClose,
      totalDeals: deals.length,
      lostReasons,
      wonReasons,
      intelligence,
      funnelData,
      velocityData,
      teamLeaderboard,
      revenueByMember,
      industryData,
      tierData,
      gradeData,
      forecastAccuracyData,
      accuracyBreakdown,
    };
  }, [deals, customers, monthlyTarget, timeRange, teamMembers]);

  const isLoading = dealsLoading || teamLoading;

  useEffect(() => {
    if (analytics) {
      setSimWinRate(analytics.winRate || 40);
      setSimAvgValue(analytics.avgDealValue || 200000);
      setSimLeads(analytics.activeCount || 20);
    }
  }, [analytics]);

  const simulatedRevenue = simLeads * simAvgValue * (simWinRate / 100);
  const simQuotaAttainment =
    monthlyTarget > 0
      ? Math.round((simulatedRevenue / monthlyTarget) * 100)
      : 0;

  const generateAIConsultant = async (promptType) => {
    if (!analytics) return;
    setAiConsultantLoading(true);
    setAiConsultantText(null);
    setSelectedPrompt(promptType);
    try {
      const intel = analytics.intelligence;
      let prompt = "";
      if (promptType === "high-risk") {
        prompt = `คุณเป็นที่ปรึกษาการขาย B2B ระดับผู้เชี่ยวชาญ วิเคราะห์ดีลเสี่ยงสูงต่อไปนี้:

ดีลเสี่ยงสูง: ${intel.highImpactRisks?.length || 0} ดีล
มูลค่าดีลเสี่ยง: ${(intel.atRiskValue || 0).toLocaleString("th-TH")} บาท
Deal ค้างนาน: ${intel.staleDeals?.length || 0} ดีล
Win Rate: ${intel.winRate || 0}%
Weighted Pipeline: ${(intel.weightedPipelineValue || 0).toLocaleString("th-TH")} บาท

ให้คำแนะนำเชิงกลยุทธ์ 5 ข้อ ภาษาไทย เฉพาะเจาะจง เพื่อกู้คืนดีลและลดความเสี่ยง`;
      } else if (promptType === "quota") {
        prompt = `วิเคราะห์โอกาสบรรลุเป้ายอดขาย:

ยอดปิดได้เดือนนี้: ${(intel.currentMonthWonValue || 0).toLocaleString("th-TH")} บาท
Weighted Pipeline: ${(intel.weightedPipelineValue || 0).toLocaleString("th-TH")} บาท
ดีลที่จะปิดใน 30 วัน: ${intel.closingSoonDeals?.length || 0} ดีล
Win Rate: ${intel.winRate || 0}%

วิเคราะห์และให้คำแนะนำ 5 ข้อเพื่อเร่งปิดเป้าหมาย ภาษาไทย`;
      } else {
        prompt = `หา Bottleneck ในกระบวนการขาย:

ดีลที่ไม่มี Next Step: ${intel.noNextStepDeals?.length || 0} ดีล
ดีล Stale: ${intel.staleDeals?.length || 0} ดีล
Avg Inactive Days: ${intel.averageInactiveDays || 0} วัน
Win Rate: ${intel.winRate || 0}%

ระบุ 5 คอขวดหลักในกระบวนการขายและวิธีแก้ไข ภาษาไทย`;
      }
      const response = await callGeminiAPI(prompt);
      setAiConsultantText(response);
    } catch {
      setAiConsultantText(
        "ไม่สามารถโหลดคำแนะนำ AI ได้ในขณะนี้ กรุณาลองอีกครั้ง",
      );
    } finally {
      setAiConsultantLoading(false);
    }
  };

  if (isLoading)
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-6">
        <Loader2 className="animate-spin text-rose-600" size={40} />
        <p className="text-sm font-medium text-slate-400">
          Loading Intelligence...
        </p>
      </div>
    );

  const memberColors = [
    "#D72F59",
    "#0ea5e9",
    "#f59e0b",
    "#10b981",
    "#ec4899",
    "#f43f5e",
  ];

  return (
    <div className="mesh-bg max-w-[1600px] mx-auto space-y-8 pb-24 px-2 sm:px-4 md:px-6 mt-4 min-h-screen relative overflow-hidden ui-enter">
      {/* Fixed Premium Ambient Glow Blobs */}
      <div className="fixed top-0 right-0 w-[600px] h-[600px] bg-rose-500/4 rounded-full blur-[130px] pointer-events-none -z-10" />
      <div className="fixed bottom-0 left-0 w-[500px] h-[500px] bg-rose-500/4 rounded-full blur-[130px] pointer-events-none -z-10" />
      {/* Ambient Glowing Orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[500px] rounded-full bg-rose-400/20 blur-[120px] pointer-events-none" />
      <div className="absolute top-[30%] right-[-5%] w-[30%] h-[400px] rounded-full bg-blue-400/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[20%] w-[50%] h-[600px] rounded-full bg-emerald-400/10 blur-[150px] pointer-events-none" />

      {/* HEADER */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <PageHeader
          icon={Activity}
          title="รายงานและการวิเคราะห์"
          description="ติดตามผลการขายและแนวโน้มของทีมในช่วงเวลาที่เลือก"
          rightContent={
            <div className="flex flex-col md:flex-row items-center justify-between w-full gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 bg-white/70 dark:bg-white/[0.06] p-1 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-sm">
                  <DateRangePicker
                    value={dateRange}
                    onChange={setDateRange}
                    customFrom={customDateFrom}
                    customTo={customDateTo}
                    onCustomChange={(type, val) => {
                      if (type === "from") setCustomDateFrom(val);
                      else setCustomDateTo(val);
                    }}
                  />
                </div>
                <select
                  aria-label="ช่วงแนวโน้ม"
                  value={timeRange}
                  onChange={(e) => setTimeRange(e.target.value)}
                  className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-white/20 dark:bg-slate-900 dark:text-white lg:hidden"
                >
                  <option value="3m">แนวโน้ม 3 เดือน</option>
                  <option value="6m">แนวโน้ม 6 เดือน</option>
                  <option value="12m">แนวโน้ม 12 เดือน</option>
                </select>
                <div className="flex items-center gap-1.5 bg-white/70 dark:bg-white/[0.06] p-1 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-sm hidden lg:flex">
                  {[
                    ["3m", "3 Months Trend"],
                    ["6m", "6 Months Trend"],
                    ["12m", "12 Months Trend"],
                  ].map(([val, label]) => (
                    <button
                      key={val}
                      onClick={() => setTimeRange(val)}
                      className={cn(
                        "px-4 py-2 rounded-xl text-xs font-bold transition-all duration-300 cursor-pointer",
                        timeRange === val
                          ? "bg-white dark:bg-white/15 text-rose-700 dark:text-white shadow-sm ring-1 ring-slate-200/60 dark:ring-white/10"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/10",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={() => {
                  const csvContent =
                    "data:text/csv;charset=utf-8,Deal Name,Company,Value,Stage,Date\n" +
                    deals
                      ?.map(
                        (d) =>
                          `${d.title},${d.company},${d.value},${d.stage},${d.created_at}`,
                      )
                      .join("\n");
                  const encodedUri = encodeURI(csvContent);
                  const link = document.createElement("a");
                  link.setAttribute("href", encodedUri);
                  link.setAttribute(
                    "download",
                    `analytics_export_${dateRange}.csv`,
                  );
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                }}
                className="group/export flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white/80 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-all shadow-sm cursor-pointer"
              >
                <Download
                  size={14}
                  className="group-hover/export:-translate-y-0.5 transition-transform"
                />{" "}
                Export CSV
              </button>
            </div>
          }
        />
      </motion.div>

      {/* TAB NAVIGATION */}
      <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 pb-1">
        <div className="inline-flex gap-2 bg-white/80 dark:bg-[#17171C]/80 backdrop-blur-md border border-slate-200/80 dark:border-white/10 p-1.5 rounded-2xl shadow-sm min-w-max">
          {[
            { id: "overview", label: "ภาพรวม & AI", icon: Sparkles },
            { id: "funnel", label: "กรวยการขาย & คอขวด", icon: TrendingUp },
            {
              id: "performance",
              label: "ผลงานทีม & Leaderboard",
              icon: Trophy,
            },
            {
              id: "segments",
              label: "เซกเมนต์ & เครื่องมือจำลอง",
              icon: Sliders,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                whileHover={{ scale: 1.005 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                aria-pressed={isActive}
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedPrompt(null);
                }}
                className={cn(
                  "relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 whitespace-nowrap cursor-pointer",
                  isActive
                    ? "bg-rose-100 text-rose-800 dark:bg-rose-400/15 dark:text-rose-200"
                    : "text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-white hover:shadow-sm",
                )}
              >
                <Icon size={14} strokeWidth={2.5} />
                {tab.label}
              </motion.button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
          className="space-y-8"
        >
          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <>
              {/* PRIMARY KPI RIBBON */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5">
                <MetricCard
                  title="ยอดขายเดือนนี้"
                  numericValue={analytics?.currentMonthActual}
                  formatter={(v) => formatCurrency(v)}
                  subValue={
                    monthlyTarget > 0
                      ? `Target: ${formatCurrency(monthlyTarget)}`
                      : "ตั้งเป้าหมายเพื่อดูความคืบหน้า"
                  }
                  trend={analytics?.growth}
                  icon={DollarSign}
                  color="emerald"
                  sparklineData={
                    analytics?.revenueStream?.map((m) => m.actual) || []
                  }
                  delay={0}
                />
                <MetricCard
                  title="มูลค่า Pipeline"
                  numericValue={analytics?.totalPipeline}
                  formatter={(v) => formatCurrency(v)}
                  subValue={`${analytics?.activeCount} active deals`}
                  icon={Activity}
                  color="primary"
                  sparklineData={
                    analytics?.revenueStream?.map((m) => m.unweighted) || []
                  }
                  delay={0.1}
                />
                <MetricCard
                  title="ยอดขายคาดการณ์"
                  numericValue={analytics?.intelligence?.forecastToGoalValue}
                  formatter={(v) => formatCurrency(v)}
                  subValue={`${Math.round((analytics?.intelligence?.weightedCoverageRatio || 0) * 100)}% forecast coverage`}
                  icon={ShieldCheck}
                  color="amber"
                  sparklineData={
                    analytics?.revenueStream?.map((m) => m.weighted) || []
                  }
                  delay={0.2}
                />
                <MetricCard
                  title="อัตราปิดการขาย"
                  numericValue={analytics?.winRate}
                  formatter={(v) => `${Math.round(v)}%`}
                  subValue={`12m Rolling: ${rollingWinRate12m}%`}
                  icon={Target}
                  color="emerald"
                  sparklineData={undefined}
                  delay={0.3}
                />
                <MetricCard
                  title="ระยะเวลาปิดเฉลี่ย"
                  numericValue={analytics?.avgDaysToClose}
                  formatter={(v) => `${Math.round(v)} วัน`}
                  subValue={`Avg Size ${formatCurrency(analytics?.avgDealValue)}`}
                  icon={Clock}
                  color="slate"
                  sparklineData={undefined}
                  delay={0.4}
                />
              </div>

              {analytics?.intelligence?.executiveActions?.length > 0 && (
                <details className="nova-report-actions">
                  <summary>
                    ข้อเสนอแนะสำหรับทีม{" "}
                    <span>
                      {analytics.intelligence.executiveActions.length}{" "}
                      ประเด็นที่ควรติดตาม
                    </span>
                  </summary>
                  <div>
                    {analytics.intelligence.executiveActions.map((action) => (
                      <section key={action.id}>
                        <strong>
                          {{
                            "coverage-gap":
                              "เพิ่มโอกาสการขายให้ครอบคลุมเป้าหมาย",
                            "rescue-risk": "ติดตามดีลที่มีความเสี่ยง",
                            "commit-next-30":
                              "ยืนยันดีลที่คาดว่าจะปิดใน 30 วัน",
                            "missing-next-step":
                              "กำหนดงานติดตามให้ดีลที่ยังไม่มี",
                            "stale-pipeline": "ทบทวนดีลที่ขาดการติดต่อ",
                          }[action.id] || action.title}
                        </strong>
                        <p>
                          {action.count} รายการ · มูลค่าที่เกี่ยวข้อง{" "}
                          {formatCurrency(action.impactValue)}
                        </p>
                        <button
                          onClick={() =>
                            navigate(
                              "/pipeline?filter=" +
                                (["rescue-risk", "stale-pipeline"].includes(
                                  action.id,
                                )
                                  ? "at-risk"
                                  : "all"),
                            )
                          }
                        >
                          เปิด Pipeline <ArrowRight size={13} />
                        </button>
                      </section>
                    ))}
                  </div>
                </details>
              )}

              {/* REVENUE CHART + STAGE DONUT */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-2 p-7 rounded-[2rem] bg-white/80 dark:bg-[#17171C]/80 backdrop-blur-3xl border border-slate-200/80 dark:border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-slate-900/5 dark:ring-white/5 relative overflow-hidden group hover:shadow-[0_8px_32px_rgba(215, 47, 89,0.10)] hover:border-rose-100 dark:hover:border-rose-500/20 transition-all duration-300">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 mb-8">
                    <div>
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-rose-500/20"
                          style={{
                            background:
                              "linear-gradient(135deg, #D72F59, #141416)",
                          }}
                        >
                          <Sparkles size={18} />
                        </div>
                        <h3 className="text-xl font-black tracking-tight text-slate-800 dark:text-white">
                          แนวโน้มยอดขาย
                        </h3>
                      </div>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 font-medium">
                        ยอดขายจริง เทียบคาดการณ์และเป้าหมาย
                      </p>
                    </div>
                    <div className="flex items-center gap-5 bg-slate-50 dark:bg-white/[0.04] px-4 py-2 rounded-2xl border border-slate-200/60 dark:border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Actual
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Pipeline
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm shadow-rose-500/50" />
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Weighted
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="h-[360px] w-full min-w-0 min-h-0">
                    <SafeResponsiveContainer>
                      <ComposedChart data={analytics?.revenueStream}>
                        <defs>
                          <linearGradient
                            id="colorActualAnalytics"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#10b981"
                              stopOpacity={0.35}
                            />
                            <stop
                              offset="95%"
                              stopColor="#10b981"
                              stopOpacity={0}
                            />
                          </linearGradient>
                          <linearGradient
                            id="colorPipeline"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#99f6e4"
                              stopOpacity={0.95}
                            />
                            <stop
                              offset="95%"
                              stopColor="#5eead4"
                              stopOpacity={0.4}
                            />
                          </linearGradient>
                          <linearGradient
                            id="colorWeightedAnalytics"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#D72F59"
                              stopOpacity={0.4}
                            />
                            <stop
                              offset="95%"
                              stopColor="#D72F59"
                              stopOpacity={0}
                            />
                          </linearGradient>
                          <filter
                            id="glow-chart"
                            x="-20%"
                            y="-20%"
                            width="140%"
                            height="140%"
                          >
                            <feGaussianBlur stdDeviation="6" result="blur" />
                            <feMerge>
                              <feMergeNode in="blur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="4 4"
                          vertical={false}
                          stroke="rgba(148, 163, 184, 0.15)"
                        />
                        <XAxis
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: "#94a3b8",
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                          dy={15}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: "#94a3b8",
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                          tickFormatter={formatCurrency}
                          dx={-10}
                        />
                        <Tooltip
                          content={<CustomTooltip />}
                          cursor={{ fill: "rgba(241, 245, 249, 0.05)" }}
                        />
                        <Bar
                          dataKey="unweighted"
                          name="Pipeline Volume"
                          fill="url(#colorPipeline)"
                          radius={[8, 8, 0, 0]}
                          barSize={40}
                          isAnimationActive={false}
                        />
                        <Area
                          type="monotone"
                          dataKey="actual"
                          name="Actual Revenue"
                          stroke="#10b981"
                          strokeWidth={4}
                          fill="url(#colorActualAnalytics)"
                          isAnimationActive={false}
                        />
                        <Area
                          type="monotone"
                          dataKey="weighted"
                          name="Weighted Forecast"
                          stroke="#D72F59"
                          strokeWidth={3}
                          fill="url(#colorWeightedAnalytics)"
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="weighted"
                          name="Weighted Forecast Line"
                          stroke="#D72F59"
                          strokeWidth={4}
                          filter="url(#glow-chart)"
                          dot={{
                            r: 4,
                            fill: "#D72F59",
                            strokeWidth: 2,
                            stroke: "#fff",
                          }}
                          activeDot={{
                            r: 7,
                            strokeWidth: 0,
                            fill: "#fff",
                            stroke: "#D72F59",
                          }}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="target"
                          name="Goal"
                          stroke="#94a3b8"
                          strokeWidth={2}
                          strokeDasharray="6 6"
                          dot={false}
                          isAnimationActive={false}
                          opacity={0.6}
                        />
                      </ComposedChart>
                    </SafeResponsiveContainer>
                  </div>
                </Card>

                <Card className="lg:col-span-1 p-7 rounded-[2rem] bg-white/80 dark:bg-[#17171C]/80 backdrop-blur-3xl border border-slate-200/80 dark:border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-slate-900/5 dark:ring-white/5 flex flex-col items-center group hover:shadow-[0_8px_32px_rgba(215, 47, 89,0.10)] hover:border-rose-100 dark:hover:border-rose-500/20 transition-all duration-300">
                  <div className="w-full mb-6">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-rose-500/20"
                        style={{
                          background:
                            "linear-gradient(135deg, #D72F59, #141416)",
                        }}
                      >
                        <Sparkles size={18} />
                      </div>
                      <h3 className="text-xl font-black tracking-tight text-slate-800 dark:text-white">
                        สัดส่วนขั้นตอนดีล
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 font-medium">
                      จำนวนดีลในแต่ละขั้นตอน
                    </p>
                  </div>
                  <div className="relative w-full aspect-square max-w-[260px] min-w-0 min-h-0">
                    <SafeResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={analytics?.stageData}
                          innerRadius={85}
                          outerRadius={120}
                          paddingAngle={4}
                          dataKey="value"
                          stroke="none"
                          isAnimationActive={false}
                        >
                          {analytics?.stageData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip content={<CustomTooltip />} />
                      </PieChart>
                    </SafeResponsiveContainer>
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="text-center">
                        <p className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter">
                          <AnimatedNumber value={analytics?.totalDeals || 0} />
                        </p>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 mt-1">
                          Total Deals
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="w-full mt-auto space-y-3 pt-6 border-t border-slate-100 dark:border-white/[0.06]">
                    {analytics?.stageData.map((stage) => (
                      <div
                        key={stage.name}
                        className="flex items-center justify-between group"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                            style={{ backgroundColor: stage.color }}
                          />
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                            {stage.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-xs text-slate-400 font-medium">
                            {formatCurrency(stage.totalValue)}
                          </span>
                          <span className="text-xs font-black text-slate-900 dark:text-white w-6 text-right tabular-nums">
                            {stage.value}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              {/* AI ANALYTICS CONSULTANT */}
              <div className="bg-gradient-to-br from-slate-950 via-[#23151B] to-slate-950 rounded-[2.5rem] p-8 border border-white/10 shadow-[0_20px_60px_-15px_rgba(215, 47, 89,0.4)] relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
                  <Sparkles size={160} />
                </div>
                <div className="absolute -top-40 -left-40 w-80 h-80 bg-rose-500/20 blur-[100px] rounded-full group-hover:bg-rose-500/30 transition-all duration-700 pointer-events-none" />
                <div className="absolute -bottom-40 -right-40 w-80 h-80 bg-rose-500/20 blur-[100px] rounded-full group-hover:bg-rose-500/30 transition-all duration-700 pointer-events-none" />

                <div className="flex items-center gap-3.5 mb-5 relative z-10">
                  <div className="w-11 h-11 rounded-2xl bg-rose-500/20 flex items-center justify-center border border-rose-500/30 text-rose-300">
                    <Sparkles size={20} className="animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white tracking-wide uppercase">
                      AI Analytics Consultant
                    </h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                      วิเคราะห์เจาะลึกและสรุปคำแนะนำสำหรับการตัดสินใจผู้บริหาร
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-350 mb-5 leading-relaxed max-w-2xl relative z-10">
                  เลือกหัวข้อที่ต้องการประเมินผลกลยุทธ์ทีมขาย โดยที่ปรึกษา AI
                  จะตรวจสอบจากฐานข้อมูลดีลและนัดหมายปัจจุบันของบริษัท
                  เพื่อให้วิเคราะห์ข้อกังวลเชิงลึกได้ทันที:
                </p>

                <div className="flex gap-2 flex-wrap mb-5 relative z-10">
                  {[
                    {
                      id: "high-risk",
                      label: "วิเคราะห์ดีลกลุ่มเสี่ยงสูง (High Risk)",
                      icon: AlertCircle,
                    },
                    {
                      id: "quota",
                      label: "ประเมินโอกาสทำยอดถึงเป้า (Quota Attainment)",
                      icon: Target,
                    },
                    {
                      id: "bottleneck",
                      label: "จุดคอขวดขั้นตอนการขาย (Funnel Bottleneck)",
                      icon: Clock,
                    },
                  ].map((p) => {
                    const Icon = p.icon;
                    const isActive = selectedPrompt === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          if (selectedPrompt === p.id) {
                            setSelectedPrompt(null);
                            setAiConsultantText(null);
                          } else {
                            generateAIConsultant(p.id);
                          }
                        }}
                        className={cn(
                          "flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all duration-300 shadow-sm",
                          isActive
                            ? "bg-rose-600 text-white border-rose-500 shadow-rose-500/25"
                            : "bg-white/5 text-slate-300 border-white/10 hover:bg-white/10 hover:border-white/20",
                        )}
                      >
                        <Icon size={13} />
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  {selectedPrompt && (
                    <motion.div
                      key={selectedPrompt}
                      initial={{ opacity: 0, y: 10, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: "auto" }}
                      exit={{ opacity: 0, y: -10, height: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden relative z-10"
                    >
                      <div className="relative bg-white/5 border border-white/10 rounded-2xl p-5 mt-2 text-xs leading-relaxed text-slate-200 backdrop-blur-sm overflow-hidden before:absolute before:inset-0 before:rounded-2xl before:p-[1px] before:bg-gradient-to-r before:from-rose-500/0 before:via-rose-400/40 before:to-rose-500/0 before:animate-[shimmer_3s_ease-in-out_infinite] before:pointer-events-none">
                        {aiConsultantLoading ? (
                          <div className="flex items-center gap-2 text-rose-400">
                            <Loader2 size={16} className="animate-spin" />
                            <span>AI กำลังวิเคราะห์ข้อมูล...</span>
                          </div>
                        ) : (
                          <TypewriterEffect text={aiConsultantText || ""} />
                        )}

                        {/* Quick-Action Buttons based on selected prompt */}
                        {selectedPrompt === "high-risk" && (
                          <div className="flex gap-2 mt-4 flex-wrap">
                            <button
                              onClick={() => navigate("/pipeline")}
                              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-rose-600/20 flex items-center gap-1.5 border-0 cursor-pointer animate-[fadeIn_0.5s_ease]"
                            >
                              <Briefcase size={12} /> ไปหน้าบอร์ดดีลการขาย
                              เพื่อตั้งกิจกรรมด่วน
                            </button>
                          </div>
                        )}
                        {selectedPrompt === "quota" && (
                          <div className="flex gap-2 mt-4 flex-wrap">
                            <button
                              onClick={() => navigate("/settings")}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-600/20 flex items-center gap-1.5 border-0 cursor-pointer animate-[fadeIn_0.5s_ease]"
                            >
                              <Target size={12} /> ไปหน้าการตั้งค่า
                              เพื่อปรับเป้าหมายเปรียบเทียบ
                            </button>
                          </div>
                        )}
                        {selectedPrompt === "bottleneck" && (
                          <div className="flex gap-2 mt-4 flex-wrap">
                            <button
                              onClick={() => navigate("/tools")}
                              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-rose-500/20 flex items-center gap-1.5 border-0 cursor-pointer animate-[fadeIn_0.5s_ease]"
                            >
                              <Sparkles size={12} /> ไปหน้าเครื่องมือ AI
                              เพื่อเขียนอีเมลแก้คอขวด
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* FORECAST ACCURACY DASHBOARD */}
              <Card className="p-8 rounded-[2.5rem] bg-white/80 dark:bg-[#17171C]/80 backdrop-blur-3xl border border-slate-200/80 dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.04)] ring-1 ring-slate-900/5 dark:ring-white/5 relative overflow-hidden group hover:shadow-[0_8px_32px_rgba(215, 47, 89,0.10)] hover:border-rose-100 dark:hover:border-rose-500/20 transition-all duration-300 mt-8">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
                  <div className="flex items-center gap-4">
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-rose-500/20"
                      style={{
                        background: "linear-gradient(135deg, #D72F59, #141416)",
                      }}
                    >
                      <Target size={18} strokeWidth={2.5} />
                    </div>
                    <div>
                      <h3 className="text-xl font-black tracking-tight text-slate-800 dark:text-white">
                        Forecast Accuracy
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                        ความแม่นยำของการคาดการณ์ยอดขายเทียบกับยอดจริง
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                  <div className="col-span-2 h-[300px] w-full min-w-0 min-h-0">
                    <SafeResponsiveContainer>
                      <ComposedChart data={analytics?.forecastAccuracyData}>
                        <CartesianGrid
                          strokeDasharray="4 4"
                          vertical={false}
                          stroke="rgba(148, 163, 184, 0.15)"
                        />
                        <XAxis
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: "#94a3b8",
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                          dy={15}
                        />
                        <YAxis
                          yAxisId="left"
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: "#94a3b8",
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                          tickFormatter={formatCurrency}
                          dx={-10}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: "#94a3b8",
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                          tickFormatter={(v) => `${v}%`}
                          dx={10}
                        />
                        <Tooltip
                          content={<CustomTooltip />}
                          cursor={{ fill: "rgba(241, 245, 249, 0.05)" }}
                        />
                        <Bar
                          yAxisId="left"
                          dataKey="forecast"
                          name="Forecast"
                          fill="#cbd5e1"
                          radius={[4, 4, 0, 0]}
                          barSize={30}
                          isAnimationActive={false}
                          opacity={0.6}
                        />
                        <Bar
                          yAxisId="left"
                          dataKey="actual"
                          name="Actual"
                          fill="#D72F59"
                          radius={[4, 4, 0, 0]}
                          barSize={30}
                          isAnimationActive={false}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="accuracy"
                          name="Accuracy %"
                          stroke="#10b981"
                          strokeWidth={3}
                          dot={{
                            r: 4,
                            fill: "#10b981",
                            strokeWidth: 2,
                            stroke: "#fff",
                          }}
                          isAnimationActive={false}
                        />
                      </ComposedChart>
                    </SafeResponsiveContainer>
                  </div>

                  <div className="col-span-1 bg-slate-50/50 dark:bg-white/[0.03] rounded-3xl p-6 border border-slate-200/60 dark:border-white/[0.06] flex flex-col">
                    <div className="flex items-center gap-2.5 mb-6">
                      <AlertCircle
                        size={16}
                        className="text-slate-400 dark:text-slate-500"
                        strokeWidth={2.5}
                      />
                      <p className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                        Lost Reasons Breakdown
                      </p>
                    </div>
                    <div className="space-y-4 flex-1 overflow-y-auto pr-2">
                      {analytics?.accuracyBreakdown?.length === 0 ? (
                        <div className="text-center py-6">
                          <p className="text-xs text-slate-400">
                            ยังไม่มีข้อมูลดีลที่แพ้
                          </p>
                        </div>
                      ) : (
                        analytics?.accuracyBreakdown?.map((item) => (
                          <div
                            key={item.reason}
                            className="flex flex-col gap-1 pb-3 border-b border-slate-100 dark:border-white/[0.06] last:border-0 last:pb-0"
                          >
                            <div className="flex justify-between items-center">
                              <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                                {item.reason}
                              </span>
                              <span className="text-xs font-black text-slate-900 dark:text-white bg-white dark:bg-white/10 px-2 py-0.5 rounded shadow-sm border border-slate-150 dark:border-white/10">
                                {item.count} ดีล
                              </span>
                            </div>
                            <div className="text-xs text-rose-500 dark:text-rose-400 font-semibold">
                              สูญเสียโอกาส {formatCurrency(item.value)}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            </>
          )}

          {/* TAB 2: FUNNEL */}
          {activeTab === "funnel" && (
            <Card className="p-8 rounded-[2.5rem] bg-white/80 dark:bg-[#17171C]/80 backdrop-blur-3xl border border-slate-200/80 dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.04)] ring-1 ring-slate-900/5 dark:ring-white/5 space-y-10 hover:shadow-[0_8px_32px_rgba(215, 47, 89,0.10)] hover:border-rose-100 dark:hover:border-rose-500/20 transition-all duration-300">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div
                    className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-rose-500/20"
                    style={{
                      background: "linear-gradient(135deg, #D72F59, #141416)",
                    }}
                  >
                    <TrendingUp size={18} strokeWidth={2.5} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black tracking-tight text-slate-800 dark:text-white">
                      Conversion Funnel & Velocity
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                      Analyze drop-offs and stage bottlenecks
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-medium bg-slate-50 dark:bg-white/[0.04] px-4 py-2 rounded-xl border border-slate-200/60 dark:border-white/[0.06]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/40" />{" "}
                    Excellent &gt;60%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm shadow-amber-500/40" />{" "}
                    Average
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm shadow-rose-500/40" />{" "}
                    Needs Work &lt;30%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                {/* Funnel Progress Bars */}
                <div className="col-span-2 space-y-4">
                  {analytics?.funnelData.map((item, i) => (
                    <div key={item.stage} className="relative">
                      <div className="flex items-center gap-4 mb-2">
                        <div className="w-28 shrink-0">
                          <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                            {item.label}
                          </span>
                        </div>
                        <div className="flex-1 relative h-11 bg-slate-100/50 dark:bg-white/[0.04] rounded-2xl overflow-hidden border border-slate-200/60 dark:border-white/10 shadow-inner">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${item.widthPct}%` }}
                            transition={{
                              duration: 1,
                              delay: i * 0.15,
                              ease: [0.19, 1, 0.22, 1],
                            }}
                            className="absolute top-0 left-0 h-full rounded-2xl flex items-center px-4 gap-3 shadow-md border-r border-white/40 overflow-hidden group-hover:brightness-110 transition-all duration-300"
                            style={{
                              background: `linear-gradient(135deg, ${item.color}ee, ${item.color})`,
                              boxShadow: `0 8px 24px ${item.color}40`,
                            }}
                          >
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full animate-[shimmer_2s_infinite] skew-x-12" />
                            <span className="text-xs font-black text-white">
                              {item.count} Deals
                            </span>
                            <span className="text-xs font-bold text-white bg-white/25 px-2 py-0.5 rounded-lg">
                              {formatCurrency(item.value)}
                            </span>
                          </motion.div>
                        </div>
                        <div className="w-28 shrink-0 text-right">
                          {i === 0 ? (
                            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                              Start
                            </span>
                          ) : (
                            <span
                              className={cn(
                                "text-xs font-black px-3 py-1.5 rounded-xl shadow-sm border",
                                item.conversionRate >= 60
                                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-800/40"
                                  : item.conversionRate >= 30
                                    ? "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-800/40"
                                    : "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-100 dark:border-rose-800/40",
                              )}
                            >
                              <AnimatedNumber
                                value={item.conversionRate}
                                formatter={(v) => `${Math.round(v)}%`}
                              />{" "}
                              Pass
                            </span>
                          )}
                        </div>
                      </div>
                      {i < analytics.funnelData.length - 1 && (
                        <div className="ml-28 pl-6 border-l-2 border-dashed border-slate-200 dark:border-white/10 h-4" />
                      )}
                    </div>
                  ))}
                </div>

                {/* Velocity Grid */}
                <div className="col-span-1 bg-slate-50/50 dark:bg-white/[0.03] rounded-3xl p-6 border border-slate-200/60 dark:border-white/[0.06]">
                  <div className="flex items-center gap-2.5 mb-6">
                    <div
                      className="w-7 h-7 rounded-xl flex items-center justify-center text-white shadow-sm shadow-rose-500/20"
                      style={{
                        background: "linear-gradient(135deg, #D72F59, #141416)",
                      }}
                    >
                      <Clock size={13} strokeWidth={2.5} />
                    </div>
                    <p className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                      Stage Velocity
                    </p>
                  </div>
                  <div className="space-y-4">
                    {analytics?.velocityData.map((v) => (
                      <div
                        key={v.name}
                        className="flex items-center justify-between p-4 rounded-2xl bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 shadow-sm hover:shadow-[0_4px_16px_rgba(215, 47, 89,0.10)] hover:border-rose-100 dark:hover:border-rose-500/20 transition-all duration-300"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                            {v.name}
                          </p>
                          <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-0.5">
                            {v.count} active deals
                          </p>
                        </div>
                        <div className="text-right flex items-baseline gap-1">
                          <p
                            className={cn(
                              "text-3xl font-black tabular-nums tracking-tighter",
                              v.days >= 7
                                ? "text-rose-500 dark:text-rose-400"
                                : v.days >= 4
                                  ? "text-amber-500 dark:text-amber-400"
                                  : "text-emerald-500 dark:text-emerald-400",
                            )}
                          >
                            <AnimatedNumber value={v.days} />
                          </p>
                          <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                            Days
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* WIN / LOSS REASONS */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-6 border-t border-slate-100 dark:border-white/[0.06]">
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-emerald-500/20"
                        style={{
                          background:
                            "linear-gradient(135deg, #10b981, #059669)",
                        }}
                      >
                        <ThumbsUp size={16} />
                      </div>
                      <div>
                        <h4 className="text-sm font-black tracking-tight text-slate-800 dark:text-white">
                          Win Reasons
                        </h4>
                        <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold">
                          เหตุผลเด่นที่ชนะดีลการขาย
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-800/40 px-2.5 py-1 rounded-lg">
                      {analytics?.wonCount || 0} Deals
                    </span>
                  </div>
                  <div className="space-y-4">
                    {!analytics?.wonReasons?.length ? (
                      <div className="flex flex-col items-center justify-center py-8 bg-slate-50/50 dark:bg-white/[0.02] backdrop-blur-sm border border-dashed border-slate-200/80 dark:border-white/10 rounded-2xl">
                        <div className="w-10 h-10 mb-3 rounded-full bg-white dark:bg-white/10 shadow-sm flex items-center justify-center">
                          <Info size={16} className="text-slate-400" />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                          ไม่มีข้อมูลวิเคราะห์เหตุผลการชนะดีล
                        </p>
                      </div>
                    ) : (
                      analytics.wonReasons.map((r, i) => {
                        const max = analytics.wonReasons[0].count;
                        const pct = Math.round((r.count / max) * 100);
                        return (
                          <div key={i} className="space-y-1.5 group">
                            <div className="flex justify-between items-end gap-2 text-xs">
                              <p className="font-bold text-slate-700 dark:text-slate-200 truncate flex-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                {r.reason}
                              </p>
                              <span className="font-bold text-slate-400 dark:text-slate-500">
                                {r.count}×
                              </span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(r.totalValue)}
                              </span>
                            </div>
                            <div className="h-3 bg-slate-100/50 dark:bg-white/[0.05] rounded-full overflow-hidden shadow-inner border border-slate-200/50 dark:border-white/10">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                className="h-full relative shadow-[0_0_15px_rgba(16,185,129,0.5)]"
                                style={{
                                  background:
                                    "linear-gradient(90deg, #34d399, #10b981)",
                                }}
                              >
                                <div className="absolute inset-0 bg-white/20 w-1/2 skew-x-12 -translate-x-full animate-[shimmer_2s_infinite]" />
                              </motion.div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-rose-500/20"
                        style={{
                          background:
                            "linear-gradient(135deg, #f43f5e, #e11d48)",
                        }}
                      >
                        <ThumbsDown size={16} />
                      </div>
                      <div>
                        <h4 className="text-sm font-black tracking-tight text-slate-800 dark:text-white">
                          Loss Reasons
                        </h4>
                        <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold">
                          เหตุผลและปัญหาที่เสียดีล
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-rose-500 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-800/40 px-2.5 py-1 rounded-lg">
                      {analytics?.lostCount || 0} Deals
                    </span>
                  </div>
                  <div className="space-y-4">
                    {!analytics?.lostReasons?.length ? (
                      <div className="flex flex-col items-center justify-center py-8 bg-slate-50/50 dark:bg-white/[0.02] backdrop-blur-sm border border-dashed border-slate-200/80 dark:border-white/10 rounded-2xl">
                        <div className="w-10 h-10 mb-3 rounded-full bg-white dark:bg-white/10 shadow-sm flex items-center justify-center">
                          <Info size={16} className="text-slate-400" />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                          ไม่มีข้อมูลวิเคราะห์เหตุผลการแพ้ดีล
                        </p>
                      </div>
                    ) : (
                      analytics.lostReasons.map((r, i) => {
                        const max = analytics.lostReasons[0].count;
                        const pct = Math.round((r.count / max) * 100);
                        return (
                          <div key={i} className="space-y-1.5 group">
                            <div className="flex justify-between items-end gap-2 text-xs">
                              <p className="font-bold text-slate-700 dark:text-slate-200 truncate flex-1 group-hover:text-rose-500 dark:group-hover:text-rose-400 transition-colors">
                                {r.reason}
                              </p>
                              <span className="font-bold text-slate-400 dark:text-slate-500">
                                {r.count}×
                              </span>
                              <span className="font-bold text-rose-500 dark:text-rose-400">
                                {formatCurrency(r.totalValue)}
                              </span>
                            </div>
                            <div className="h-3 bg-slate-100/50 dark:bg-white/[0.05] rounded-full overflow-hidden shadow-inner border border-slate-200/50 dark:border-white/10">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                className="h-full relative shadow-[0_0_15px_rgba(244,63,94,0.5)]"
                                style={{
                                  background:
                                    "linear-gradient(90deg, #fb7185, #f43f5e)",
                                }}
                              >
                                <div className="absolute inset-0 bg-white/20 w-1/2 skew-x-12 -translate-x-full animate-[shimmer_2s_infinite]" />
                              </motion.div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* TAB 3: PERFORMANCE */}
          {activeTab === "performance" && (
            <div className="space-y-8">
              {/* Monthly contribution chart */}
              <Card className="p-7 rounded-[2rem] bg-white/80 dark:bg-[#17171C]/80 backdrop-blur-3xl border border-slate-200/80 dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.04)] ring-1 ring-slate-900/5 dark:ring-white/5 group hover:shadow-[0_8px_32px_rgba(215, 47, 89,0.10)] hover:border-rose-100 dark:hover:border-rose-500/20 transition-all duration-300">
                <div className="mb-6">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-rose-500/20"
                      style={{
                        background: "linear-gradient(135deg, #D72F59, #141416)",
                      }}
                    >
                      <Sparkles size={18} />
                    </div>
                    <h3 className="text-xl font-black tracking-tight text-slate-800 dark:text-white">
                      Monthly Revenue Contribution
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 font-medium">
                    Monthly won deal values by team member
                  </p>
                </div>
                <div className="h-[320px] w-full min-w-0 min-h-0">
                  <SafeResponsiveContainer>
                    <ComposedChart data={analytics?.revenueByMember}>
                      <CartesianGrid
                        strokeDasharray="4 4"
                        vertical={false}
                        stroke="rgba(148, 163, 184, 0.15)"
                      />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{
                          fill: "#94a3b8",
                          fontSize: 11,
                          fontWeight: "700",
                        }}
                        dy={15}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{
                          fill: "#94a3b8",
                          fontSize: 11,
                          fontWeight: "700",
                        }}
                        tickFormatter={formatCurrency}
                        dx={-10}
                      />
                      <Tooltip
                        content={<CustomTooltip />}
                        cursor={{ fill: "rgba(241, 245, 249, 0.05)" }}
                      />
                      {(teamMembers || []).map((m, idx) => (
                        <Area
                          key={m.id}
                          type="monotone"
                          dataKey={m.name}
                          name={m.name}
                          stackId="1"
                          stroke={memberColors[idx % memberColors.length]}
                          fill={memberColors[idx % memberColors.length]}
                          fillOpacity={0.4}
                          isAnimationActive={false}
                        />
                      ))}
                    </ComposedChart>
                  </SafeResponsiveContainer>
                </div>
              </Card>

              {/* Leaderboard Cards */}
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div
                    className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-amber-500/20"
                    style={{
                      background: "linear-gradient(135deg, #f59e0b, #d97706)",
                    }}
                  >
                    <Trophy size={18} strokeWidth={2.5} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black tracking-tight text-slate-800 dark:text-white">
                      Elite Leaderboard
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                      Top performers & Quota attainment
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {analytics?.teamLeaderboard.map((m, i) => (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                      onClick={() => setSelectedRep(m)}
                      className={cn(
                        "p-6 rounded-3xl border shadow-sm hover:shadow-xl transition-all duration-350 relative overflow-hidden group cursor-pointer hover:ring-2 hover:ring-rose-400/50",
                        i === 0
                          ? "bg-gradient-to-b from-amber-50/80 to-white dark:from-amber-950/30 dark:to-[#17171C] border-amber-300 dark:border-amber-700/50 ring-2 ring-amber-400/10 shadow-amber-500/5"
                          : i === 1
                            ? "bg-gradient-to-b from-slate-50/80 to-white dark:from-slate-900/40 dark:to-[#17171C] border-slate-200/80 dark:border-white/10"
                            : i === 2
                              ? "bg-gradient-to-b from-orange-50/30 to-white dark:from-orange-950/20 dark:to-[#17171C] border-orange-200/60 dark:border-orange-800/40"
                              : "bg-white dark:bg-[#17171C]/80 border-slate-200/80 dark:border-white/10",
                      )}
                    >
                      {i === 0 && (
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/60 dark:via-white/10 to-transparent skew-x-12 -translate-x-[150%] animate-[shimmer_3s_infinite] pointer-events-none z-0" />
                      )}

                      {/* Ranking Medals */}
                      <div className="absolute top-4 right-4 flex items-center gap-1.5 relative z-10">
                        {i === 0 && (
                          <span className="text-[10px] font-black text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/40 px-2 py-0.5 rounded-md tracking-wider">
                            👑 CHAMPION
                          </span>
                        )}
                        {i === 0 ? (
                          <div className="text-4xl drop-shadow-md">🏆</div>
                        ) : i === 1 ? (
                          <div className="text-4xl drop-shadow-md">🥈</div>
                        ) : i === 2 ? (
                          <div className="text-4xl drop-shadow-md">🥉</div>
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-xs font-black text-slate-400 dark:text-slate-400 border border-slate-200 dark:border-white/10">
                            #{i + 1}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-4 mb-6">
                        <div
                          className={cn(
                            "p-0.5 rounded-2xl shadow-md",
                            i === 0
                              ? "bg-gradient-to-br from-amber-400 via-yellow-500 to-orange-500"
                              : "bg-gradient-to-br from-rose-400 to-rose-500",
                          )}
                        >
                          <div
                            className={cn(
                              "w-14 h-14 rounded-xl flex items-center justify-center text-white font-black text-xl border-2 border-white dark:border-white/20",
                              m.color?.split(" ")[0] || "bg-rose-600",
                            )}
                          >
                            {m.name.charAt(0)}
                          </div>
                        </div>
                        <div>
                          <p className="font-black text-slate-800 dark:text-white text-lg leading-tight">
                            {m.name}
                          </p>
                          <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold mt-0.5">
                            {m.role}
                          </p>
                        </div>
                      </div>

                      {/* Stats grid */}
                      <div className="grid grid-cols-3 gap-3 mb-6">
                        <div className="text-center p-3 rounded-2xl bg-slate-50/80 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.06] group-hover:bg-white dark:group-hover:bg-white/[0.08] transition-colors">
                          <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
                            <AnimatedNumber value={m.wonThisMonthCount} />
                          </p>
                          <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mt-1">
                            Won
                          </p>
                        </div>
                        <div className="text-center p-3 rounded-2xl bg-slate-50/80 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.06] group-hover:bg-white dark:group-hover:bg-white/[0.08] transition-colors">
                          <p
                            className={cn(
                              "text-xl font-black tabular-nums",
                              m.winRate >= 50
                                ? "text-emerald-500 dark:text-emerald-400"
                                : m.winRate >= 30
                                  ? "text-amber-500 dark:text-amber-400"
                                  : "text-rose-500 dark:text-rose-400",
                            )}
                          >
                            <AnimatedNumber value={m.winRate} />%
                          </p>
                          <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mt-1">
                            Win Rate
                          </p>
                        </div>
                        <div className="text-center p-3 rounded-2xl bg-slate-50/80 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.06] group-hover:bg-white dark:group-hover:bg-white/[0.08] transition-colors">
                          <p className="text-xl font-black text-blue-500 dark:text-blue-400 tabular-nums">
                            <AnimatedNumber value={m.activeCount} />
                          </p>
                          <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mt-1">
                            Active
                          </p>
                        </div>
                      </div>

                      {/* Quota Progress */}
                      <div className="space-y-2.5">
                        <div className="flex justify-between items-end">
                          <div>
                            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-0.5">
                              Quota Attainment
                            </p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                              {formatCurrency(m.wonThisMonthValue)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-0.5">
                              Goal {formatCurrency(m.goal || 0)}
                            </p>
                            <p
                              className={cn(
                                "text-sm font-black tabular-nums px-2 py-0.5 rounded-lg inline-block",
                                m.goalAchievement >= 100
                                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400"
                                  : m.goalAchievement >= 70
                                    ? "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400"
                                    : "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400",
                              )}
                            >
                              <AnimatedNumber value={m.goalAchievement} />%
                            </p>
                          </div>
                        </div>
                        <div className="h-3 w-full bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden shadow-inner">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{
                              width: `${Math.min(100, m.goalAchievement)}%`,
                            }}
                            transition={{
                              duration: 1.5,
                              ease: [0.19, 1, 0.22, 1],
                            }}
                            className={cn(
                              "h-full rounded-full relative",
                              m.goalAchievement >= 100
                                ? "bg-gradient-to-r from-emerald-400 to-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"
                                : m.goalAchievement >= 70
                                  ? "bg-gradient-to-r from-amber-400 to-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]"
                                  : "bg-gradient-to-r from-rose-400 to-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]",
                            )}
                          >
                            <div className="absolute inset-0 bg-white/20 w-1/2 skew-x-12 -translate-x-full animate-[shimmer_2s_infinite]" />
                          </motion.div>
                        </div>
                        <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-2">
                          Active Pipeline:{" "}
                          <span className="text-slate-600 dark:text-slate-300 font-bold">
                            {formatCurrency(m.activePipelineValue)}
                          </span>
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SEGMENTS */}
          {activeTab === "segments" && (
            <div className="space-y-8">
              {/* Row 1: Grade distribution & Tier distribution */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-1 p-7 rounded-[2rem] bg-white/80 dark:bg-[#17171C]/80 backdrop-blur-3xl border border-slate-200/80 dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.04)] ring-1 ring-slate-900/5 dark:ring-white/5 flex flex-col items-center group hover:shadow-[0_8px_32px_rgba(215, 47, 89,0.10)] hover:border-rose-100 dark:hover:border-rose-500/20 transition-all duration-300">
                  <div className="w-full mb-6">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-rose-500/20"
                        style={{
                          background:
                            "linear-gradient(135deg, #D72F59, #141416)",
                        }}
                      >
                        <Sparkles size={18} />
                      </div>
                      <h3 className="text-xl font-black tracking-tight text-slate-800 dark:text-white">
                        Revenue by Customer Grade
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 font-medium">
                      Won deal values across VIP to At-risk groups
                    </p>
                  </div>
                  <div className="relative w-full aspect-square max-w-[220px] min-w-0 min-h-0">
                    {analytics?.gradeData?.length > 0 ? (
                      <>
                        <SafeResponsiveContainer>
                          <PieChart>
                            <Pie
                              data={analytics.gradeData}
                              innerRadius={70}
                              outerRadius={100}
                              paddingAngle={4}
                              dataKey="value"
                              stroke="none"
                              isAnimationActive={false}
                            >
                              {analytics.gradeData.map((entry, index) => (
                                <Cell
                                  key={`cell-${index}`}
                                  fill={entry.color}
                                />
                              ))}
                            </Pie>
                            <Tooltip content={<CustomTooltip />} />
                          </PieChart>
                        </SafeResponsiveContainer>
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="text-center">
                            <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                              Revenue
                            </p>
                            <p className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                              {formatCurrency(
                                analytics.gradeData.reduce(
                                  (s, g) => s + g.value,
                                  0,
                                ),
                              )}
                            </p>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50/50 dark:bg-white/[0.02] backdrop-blur-sm border border-dashed border-slate-200/80 dark:border-white/10 rounded-full m-4">
                        <Info size={16} className="text-slate-400 mb-2" />
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium text-center px-4">
                          ไม่มีข้อมูลยอดขายแยกตามเกรด
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="w-full mt-auto space-y-3 pt-6 border-t border-slate-100 dark:border-white/[0.06]">
                    {analytics?.gradeData.map((grade) => (
                      <div
                        key={grade.name}
                        className="flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                            style={{ backgroundColor: grade.color }}
                          />
                          <span className="font-semibold text-slate-600 dark:text-slate-300">
                            {grade.name}
                          </span>
                        </div>
                        <span className="font-black text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(grade.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="lg:col-span-2 p-7 rounded-[2rem] bg-white/80 dark:bg-[#17171C]/80 backdrop-blur-3xl border border-slate-200/80 dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.04)] ring-1 ring-slate-900/5 dark:ring-white/5 group hover:shadow-[0_8px_32px_rgba(215, 47, 89,0.10)] hover:border-rose-100 dark:hover:border-rose-500/20 transition-all duration-300">
                  <div className="mb-6">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-rose-500/20"
                        style={{
                          background:
                            "linear-gradient(135deg, #D72F59, #141416)",
                        }}
                      >
                        <Sparkles size={18} />
                      </div>
                      <h3 className="text-xl font-black tracking-tight text-slate-800 dark:text-white">
                        Revenue & Pipeline by Customer Tier
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 font-medium">
                      Comparison of closed revenue vs active pipeline per tier
                    </p>
                  </div>
                  <div className="h-[280px] w-full min-w-0 min-h-0">
                    <SafeResponsiveContainer>
                      <BarChart data={analytics?.tierData}>
                        <defs>
                          <linearGradient
                            id="colorTierRevenue"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#10b981"
                              stopOpacity={0.95}
                            />
                            <stop
                              offset="95%"
                              stopColor="#10b981"
                              stopOpacity={0.45}
                            />
                          </linearGradient>
                          <linearGradient
                            id="colorTierPipeline"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#D72F59"
                              stopOpacity={0.95}
                            />
                            <stop
                              offset="95%"
                              stopColor="#D72F59"
                              stopOpacity={0.45}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="4 4"
                          vertical={false}
                          stroke="rgba(148, 163, 184, 0.15)"
                        />
                        <XAxis
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: "#94a3b8",
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: "#94a3b8",
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                          tickFormatter={formatCurrency}
                          dx={-10}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <Bar
                          dataKey="revenue"
                          name="Closed Won Revenue"
                          fill="url(#colorTierRevenue)"
                          radius={[6, 6, 0, 0]}
                          barSize={25}
                          isAnimationActive={false}
                        />
                        <Bar
                          dataKey="pipeline"
                          name="Active Pipeline"
                          fill="url(#colorTierPipeline)"
                          radius={[6, 6, 0, 0]}
                          barSize={25}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </SafeResponsiveContainer>
                  </div>
                </Card>
              </div>

              {/* Row 2: Revenue by industry & Quota simulator */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-7 rounded-[2rem] bg-white/80 dark:bg-[#17171C]/80 backdrop-blur-3xl border border-slate-200/80 dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.04)] ring-1 ring-slate-900/5 dark:ring-white/5 group hover:shadow-[0_8px_32px_rgba(215, 47, 89,0.10)] hover:border-rose-100 dark:hover:border-rose-500/20 transition-all duration-300">
                  <div className="mb-6">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-rose-500/20"
                        style={{
                          background:
                            "linear-gradient(135deg, #D72F59, #141416)",
                        }}
                      >
                        <Sparkles size={18} />
                      </div>
                      <h3 className="text-xl font-black tracking-tight text-slate-800 dark:text-white">
                        Top Industries by Revenue
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 font-medium">
                      Won deal volumes in top 5 market sectors
                    </p>
                  </div>
                  <div className="h-[280px] w-full min-w-0 min-h-0">
                    {analytics?.industryData?.length > 0 ? (
                      <SafeResponsiveContainer>
                        <BarChart
                          data={analytics.industryData}
                          layout="vertical"
                        >
                          <defs>
                            <linearGradient
                              id="colorIndustryRevenue"
                              x1="0"
                              y1="0"
                              x2="1"
                              y2="0"
                            >
                              <stop
                                offset="5%"
                                stopColor="#D72F59"
                                stopOpacity={0.95}
                              />
                              <stop
                                offset="95%"
                                stopColor="#141416"
                                stopOpacity={0.55}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="4 4"
                            horizontal={false}
                            stroke="rgba(148, 163, 184, 0.15)"
                          />
                          <XAxis
                            type="number"
                            axisLine={false}
                            tickLine={false}
                            tick={{
                              fill: "#94a3b8",
                              fontSize: 10,
                              fontWeight: "700",
                            }}
                            tickFormatter={formatCurrency}
                          />
                          <YAxis
                            dataKey="name"
                            type="category"
                            axisLine={false}
                            tickLine={false}
                            tick={{
                              fill: "#94a3b8",
                              fontSize: 10,
                              fontWeight: "700",
                            }}
                            width={80}
                          />
                          <Tooltip content={<CustomTooltip />} />
                          <Bar
                            dataKey="revenue"
                            name="Revenue"
                            fill="url(#colorIndustryRevenue)"
                            radius={[0, 6, 6, 0]}
                            barSize={16}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      </SafeResponsiveContainer>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center bg-slate-50/50 dark:bg-white/[0.02] backdrop-blur-sm border border-dashed border-slate-200/80 dark:border-white/10 rounded-2xl">
                        <div className="w-10 h-10 mb-3 rounded-full bg-white dark:bg-white/10 shadow-sm flex items-center justify-center">
                          <Info size={16} className="text-slate-400" />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                          ไม่มีข้อมูลวิเคราะห์อุตสาหกรรมในระบบ
                        </p>
                      </div>
                    )}
                  </div>
                </Card>

                {/* AI Sales Quota Simulator */}
                <Card className="p-7 rounded-[2rem] bg-white/80 dark:bg-[#17171C]/80 backdrop-blur-3xl border border-slate-200/80 dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.04)] ring-1 ring-slate-900/5 dark:ring-white/5 flex flex-col justify-between group hover:shadow-[0_8px_32px_rgba(215, 47, 89,0.10)] hover:border-rose-100 dark:hover:border-rose-500/20 transition-all duration-300">
                  <div>
                    <div className="flex items-center gap-2.5 mb-5">
                      <div
                        className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md shadow-rose-500/20"
                        style={{
                          background:
                            "linear-gradient(135deg, #D72F59, #141416)",
                        }}
                      >
                        <Sliders size={16} />
                      </div>
                      <h3 className="text-xl font-black tracking-tight text-slate-800 dark:text-white">
                        AI Sales Quota Simulator
                      </h3>
                    </div>

                    <div className="space-y-4">
                      {/* Win Rate Slider */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-slate-500 dark:text-slate-400">
                            อัตราการปิดดีลสำเร็จ (Win Rate)
                          </span>
                          <span className="text-rose-600 dark:text-rose-400 font-bold">
                            {simWinRate}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={simWinRate}
                          onChange={(e) =>
                            setSimWinRate(Number(e.target.value))
                          }
                          className="w-full h-2 bg-slate-100 dark:bg-white/10 rounded-lg appearance-none cursor-pointer accent-rose-600"
                        />
                      </div>

                      {/* Avg Deal Size Slider */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-slate-500 dark:text-slate-400">
                            มูลค่าดีลเฉลี่ย (Average Deal Size)
                          </span>
                          <span className="text-rose-600 dark:text-rose-400 font-bold">
                            {formatCurrency(simAvgValue)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="10000"
                          max="2000000"
                          step="10000"
                          value={simAvgValue}
                          onChange={(e) =>
                            setSimAvgValue(Number(e.target.value))
                          }
                          className="w-full h-2 bg-slate-100 dark:bg-white/10 rounded-lg appearance-none cursor-pointer accent-rose-600"
                        />
                      </div>

                      {/* Leads Count Slider */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-slate-500 dark:text-slate-400">
                            จำนวนดีลลีดที่ดูแล (Active Leads)
                          </span>
                          <span className="text-rose-600 dark:text-rose-400 font-bold">
                            {simLeads} ราย
                          </span>
                        </div>
                        <input
                          type="range"
                          min="1"
                          max="100"
                          value={simLeads}
                          onChange={(e) => setSimLeads(Number(e.target.value))}
                          className="w-full h-2 bg-slate-100 dark:bg-white/10 rounded-lg appearance-none cursor-pointer accent-rose-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Simulator Results */}
                  <div className="mt-6 pt-5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                        คาดการณ์รายได้จำลอง
                      </p>
                      <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
                        {formatCurrency(simulatedRevenue)}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                        เป้าหมายประจำเดือน: {formatCurrency(monthlyTarget)}
                      </p>
                    </div>

                    <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
                      <svg className="w-full h-full transform -rotate-90 overflow-visible">
                        <defs>
                          <filter
                            id="gauge-glow"
                            x="-20%"
                            y="-20%"
                            width="140%"
                            height="140%"
                          >
                            <feDropShadow
                              dx="0"
                              dy="2"
                              stdDeviation="3"
                              floodColor={
                                simQuotaAttainment >= 100
                                  ? "#10b981"
                                  : simQuotaAttainment >= 70
                                    ? "#f59e0b"
                                    : "#ef4444"
                              }
                              floodOpacity="0.4"
                            />
                          </filter>
                        </defs>
                        {/* Background Circle */}
                        <circle
                          cx="48"
                          cy="48"
                          r="40"
                          stroke="currentColor"
                          className="text-slate-200 dark:text-white/10"
                          strokeWidth="6"
                          fill="transparent"
                          strokeDasharray="4 6"
                        />
                        {/* Foreground Circle */}
                        <motion.circle
                          cx="48"
                          cy="48"
                          r="40"
                          stroke={
                            simQuotaAttainment >= 100
                              ? "#10b981"
                              : simQuotaAttainment >= 70
                                ? "#f59e0b"
                                : "#ef4444"
                          }
                          strokeWidth="8"
                          fill="transparent"
                          strokeDasharray={2 * Math.PI * 40}
                          animate={{
                            strokeDashoffset:
                              2 *
                              Math.PI *
                              40 *
                              (1 - Math.min(100, simQuotaAttainment) / 100),
                          }}
                          transition={{ duration: 0.5, ease: "easeOut" }}
                          strokeLinecap="round"
                          filter="url(#gauge-glow)"
                        />
                      </svg>
                      <div className="absolute flex flex-col items-center justify-center">
                        <span
                          className={cn(
                            "text-base font-black tabular-nums leading-none",
                            simQuotaAttainment >= 100
                              ? "text-emerald-600 dark:text-emerald-400"
                              : simQuotaAttainment >= 70
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-rose-500 dark:text-rose-400",
                          )}
                        >
                          {simQuotaAttainment}%
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase mt-1 tracking-wider">
                          Quota
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* AI Strategy for Simulator */}
                  <div className="mt-4 p-4 bg-rose-50/50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-800/30 rounded-2xl text-[10px] text-rose-800 dark:text-rose-300 leading-relaxed whitespace-pre-line font-semibold">
                    <span className="font-bold flex items-center gap-1.5 mb-1.5 text-rose-750 dark:text-rose-200">
                      <Sparkles
                        size={11}
                        className="text-rose-600 dark:text-rose-400"
                      />
                      กลยุทธ์ AI แนะนำจากตัวเลขจำลอง:
                    </span>
                    {(() => {
                      if (simQuotaAttainment >= 100) {
                        return `🎉 ยอดเยี่ยมมาก! การจำลองชี้ว่ากลยุทธ์นี้สามารถบรรลุเป้าหมายยอดขายประจำเดือนโดยได้รับรายได้คาดการณ์ ${formatCurrency(simulatedRevenue)} (${simQuotaAttainment}% ของเป้า)`;
                      }
                      const strategies = [];
                      if (simWinRate < 45) {
                        strategies.push(
                          "• อัตราการปิดดีลต่ำกว่า 45%: แนะนำให้จัดเทรนนิ่งทักษะการเจรจา (Negotiation) และทบทวนขั้นตอนนัดเจอ (Playbook) ของทีมอย่างรัดกุม",
                        );
                      }
                      if (simAvgValue < 300000) {
                        strategies.push(
                          "• ขนาดดีลเฉลี่ยต่ำ: ควรทำ Cross-sell หรือเสนอพ่วงสินค้า Server / Network / UPS เพื่อดึงมูลค่าดีลเดี่ยวให้สูงขึ้น",
                        );
                      }
                      if (simLeads < 15) {
                        strategies.push(
                          "• ลูกค้าใหม่ต่ำเกินไป: ฝ่ายการตลาดควรร่วมมือทำโปรแกรมดึงลีดใหม่ และใช้ AI PDF Scanner แฟลชสเปกราคาดีลเก่ากลับมาคุยอีกครั้ง",
                        );
                      }
                      return strategies.length > 0
                        ? strategies.join("\n")
                        : `• ยอดจำลองยังห่างจากเป้าอีก ${formatCurrency(monthlyTarget - simulatedRevenue)}: แนะนำให้หาลูกค้าเป้าหมายเพิ่ม 2-3 ราย หรือเพิ่มขนาดดีลเฉลี่ยขึ้นเล็กน้อย`;
                    })()}
                  </div>
                </Card>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {selectedRep && (
        <RepDrilldown
          member={selectedRep}
          deals={allDeals || []}
          monthlyTarget={monthlyTarget}
          onClose={() => setSelectedRep(null)}
        />
      )}
    </div>
  );
}
