import {
  useState,
  useMemo,
  forwardRef,
  useRef,
  memo,
  useCallback,
  useEffect,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import {
  Search,
  Filter,
  Star,
  TrendingUp,
  AlertTriangle,
  CheckSquare,
  Zap,
  Users,
  ArrowLeft,
  Clock,
  GripVertical,
  ChevronRight,
  LayoutGrid,
  List,
  ThumbsUp,
  ThumbsDown,
  Eye,
  Plus,
  Briefcase,
  Sparkles,
  Columns3,
  Target,
  ArrowUpDown,
  Calendar,
  User,
  CheckCircle2,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { cn, parseYearMonth } from "../../lib/utils";
import { formatFullCurrency as formatCurrency } from "../../lib/formatters";
import {
  useHorizontalScroll,
  usePipelineKeyboard,
} from "../../hooks/useHorizontalScroll";
import { STAGE_IDS } from "../../lib/constants";
import WinLossModal from "./WinLossModal";
import { useAuth } from "../../hooks/useAuth";
import { useSubscription } from "../../hooks/useSubscription";
import { useAppStore } from "../../store/useAppStore";
import { Button } from "../ui/Button";
import {
  normalizeDealForIntelligence,
  getCloseDateUrgency,
} from "../../utils/salesIntelligence";
import AIFollowUpModal from "./AIFollowUpModal";
import { isCarriedOverDeal } from "../../utils/pipelineMonth";
import BulkDealActionsDialog from "./BulkDealActionsDialog";

const STAGE_CONFIG = {
  lead: {
    label: "ลูกค้าใหม่",
    shortDesc: "คัดกรองความต้องการและงบประมาณเบื้องต้น",
    playbook: [
      "ติดต่อแนะนำตัวและสำรวจ Pain Point หลักของลูกค้า",
      "ประเมินงบประมาณและผู้มีอำนาจตัดสินใจ (Decision Maker)",
      "นัดหมายเวลาทำ Discovery Call หรือสาธิตโซลูชัน",
    ],
    icon: <Search size={14} />,
    dot: "bg-slate-400",
    accent: "text-slate-700 dark:text-slate-300",
    badgeCls: "bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10",
    dotColor: "#64748b",
    columnBorder: "border-black/[0.06]",
    dragOverClass: "border-slate-400 ring-slate-400/30",
  },
  contact: {
    label: "นัดเจอ",
    shortDesc: "นำเสนอแนวทางแก้ปัญหาและเก็บ Requirement เชิงลึก",
    playbook: [
      "นำเสนอโซลูชันและ Case Study ที่ตรงกับธุรกิจลูกค้า",
      "ยืนยันขอบเขตงาน (Scope) และ Timeline การใช้งาน",
      "สรุปรายละเอียดเพื่อจัดทำใบเสนอราคา",
    ],
    icon: <Users size={14} />,
    dot: "bg-amber-500",
    accent: "text-amber-800 dark:text-amber-300",
    badgeCls: "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30",
    dotColor: "#f59e0b",
    columnBorder: "border-amber-200/60",
    dragOverClass: "border-amber-400 ring-amber-400/30",
  },
  proposal: {
    label: "เสนอราคา",
    shortDesc: "ส่งใบเสนอราคาและติดตามข้อซักถามภายใน 3–5 วัน",
    playbook: [
      "ส่งใบเสนอราคาฉบับสมบูรณ์พร้อมตารางเปรียบเทียบความคุ้มค่า",
      "โทรติดตามผลภายใน 3 วันเพื่อตอบข้อกังวลเรื่องราคา/สเปก",
      "ปรับจูนแพ็กเกจหรือเงื่อนไขการชำระเงินให้ปิดง่ายขึ้น",
    ],
    icon: <TrendingUp size={14} />,
    dot: "bg-sky-500",
    accent: "text-sky-800 dark:text-sky-300",
    badgeCls: "bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30",
    dotColor: "#0ea5e9",
    columnBorder: "border-sky-200/60",
    dragOverClass: "border-sky-400 ring-sky-400/30",
  },
  negotiation: {
    label: "กำลังปิด",
    shortDesc: "เจรจาเงื่อนไขสุดท้ายและติดตามเอกสาร PO / สัญญา",
    playbook: [
      "ยืนยันราคาสุดท้ายและเงื่อนไขสัญญากับผู้มีอำนาจอนุมัติ",
      "ส่งร่างสัญญา / ใบสั่งซื้อ (PO) และกำหนดวันเซ็นชัดเจน",
      "เตรียมทีมส่งมอบงานทันทีที่ได้รับการอนุมัติ",
    ],
    icon: <Zap size={14} />,
    dot: "bg-[#FACC15]",
    accent: "text-[#18181A] dark:text-[#FACC15]",
    badgeCls: "bg-[#FEF9C3] dark:bg-[#FACC15]/20 text-[#18181A] dark:text-[#FACC15] border-[#FACC15]/60 dark:border-[#FACC15]/30",
    dotColor: "#EAB308",
    columnBorder: "border-[#FACC15]/50",
    dragOverClass: "border-[#FACC15] ring-[#FACC15]/40",
  },
  won: {
    label: "ปิดได้ ✓",
    shortDesc: "ปิดการขายสำเร็จ — ออกใบแจ้งหนี้และส่งมอบงาน",
    playbook: [
      "ออกใบแจ้งหนี้ (Invoice) และยืนยันกำหนดชำระเงิน",
      "Kick-off ส่งมอบงานให้ลูกค้าตามข้อตกลง",
      "ตั้งเตือนติดตามความพึงพอใจและโอกาส Upsell / ต่อสัญญา",
    ],
    icon: <ThumbsUp size={14} />,
    dot: "bg-emerald-500",
    accent: "text-emerald-800 dark:text-emerald-300",
    badgeCls: "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
    dotColor: "#10b981",
    columnBorder: "border-emerald-200/60",
    dragOverClass: "border-emerald-400 ring-emerald-400/30",
  },
  lost: {
    label: "ปิดไม่ได้",
    shortDesc: "บันทึกสาเหตุที่พลาดดีลเพื่อใช้วิเคราะห์และกลับไปดูแลในอนาคต",
    playbook: [
      "บันทึกสาเหตุหลักที่ลูกค้ายังไม่ตัดสินใจ (ราคา / คู่แข่ง / ชะลองบ)",
      "ตั้งเตือน Win-Back ติดต่อกลับในอีก 90 วัน",
    ],
    icon: <ThumbsDown size={14} />,
    dot: "bg-rose-500",
    accent: "text-rose-700 dark:text-rose-300",
    badgeCls: "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30",
    dotColor: "#f43f5e",
    columnBorder: "border-rose-200/60",
    dragOverClass: "border-rose-400 ring-rose-400/30",
  },
};

const STAGES = STAGE_IDS;

const isOpenOverdue = (deal) =>
  !["won", "lost"].includes(deal.stage) &&
  (deal.urgency === "overdue" || deal.carriedOver);

const toLocalISODate = (date) => {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const KANBAN_PAGE_SIZE = 25;

const QUICK_FILTERS = [
  { id: "all", label: "ทั้งหมด", icon: Filter },
  { id: "my-deals", label: "ของฉัน", icon: Star },
  { id: "high-value", label: "มูลค่าสูง ≥1M", icon: TrendingUp },
  { id: "overdue", label: "เลยกำหนดปิด", icon: Clock },
  { id: "at-risk", label: "หยุดนิ่ง >7ว", icon: AlertTriangle },
];

const formatCompactBaht = (val) =>
  new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number(val) || 0);

export default function PipelineBoard({
  deals = [],
  onDealClick,
  onUpdateDeal,
  onAddDeal,
  selectedMonth,
  selectedYear,
  initialFilter = "all",
  onFilterChange,
  onDeleteDeals,
  controlledViewMode,
  onViewModeChange,
  onBulkDealAction,
  bulkProgress,
}) {
  const { user } = useAuth();
  const { shouldBlockBasic, isGuestAccount } = useSubscription();
  const openPaywall = useAppStore((state) => state.openPaywall);

  const [activeFilter, setActiveFilter] = useState(initialFilter);
  const [focusedStage, setFocusedStage] = useState(null);
  const [compactEmpty, setCompactEmpty] = useState(true);
  const [expandedEmptyStages, setExpandedEmptyStages] = useState([]);
  const [selectedDealId, setSelectedDealId] = useState(null);
  const [reasonModal, setReasonModal] = useState({
    open: false,
    dealId: null,
    targetStage: null,
  });
  const [pinnedDealIds, setPinnedDealIds] = useState([]);
  const [selectedDealIds, setSelectedDealIds] = useState([]);
  const [bulkAction, setBulkAction] = useState(null); // 'lost' | 'reschedule' | 'next_step'
  const [aiModalDeal, setAiModalDeal] = useState(null);
  const [localDeals, setLocalDeals] = useState(deals);
  const [spotlightSort, setSpotlightSort] = useState("focus"); // 'focus' | 'value' | 'probability' | 'urgency'
  const [tableSort, setTableSort] = useState({ key: "value", dir: "desc" });

  const isDraggingRef = useRef(false);
  const [isDraggingAny, setIsDraggingAny] = useState(false);
  const [dragTargetStage, setDragTargetStage] = useState(null);
  const [moveError, setMoveError] = useState(null);
  const pendingMoveIdsRef = useRef(new Set());
  const pendingMoveSnapshotsRef = useRef(new Map());

  useEffect(() => {
    if (!isDraggingRef.current && pendingMoveIdsRef.current.size === 0) {
      setLocalDeals(deals);
      return;
    }

    setLocalDeals((currentDeals) =>
      deals.map((deal) => {
        if (!pendingMoveIdsRef.current.has(deal.id)) return deal;
        const optimisticDeal = currentDeals.find(
          (current) => current.id === deal.id,
        );
        return optimisticDeal ? { ...deal, ...optimisticDeal } : deal;
      }),
    );
  }, [deals]);

  const scrollRef = useHorizontalScroll();
  const [internalViewMode, setInternalViewMode] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 768
      ? "list"
      : "kanban",
  );
  const viewMode = controlledViewMode || internalViewMode;
  const handleViewModeChange = useCallback(
    (nextViewMode) => {
      if (controlledViewMode === undefined) {
        setInternalViewMode(nextViewMode);
      }
      onViewModeChange?.(nextViewMode);
    },
    [controlledViewMode, onViewModeChange],
  );

  useEffect(() => {
    setActiveFilter(initialFilter);
  }, [initialFilter]);

  const handleFilterChange = useCallback(
    (filterId) => {
      setActiveFilter(filterId);
      onFilterChange?.(filterId);
    },
    [onFilterChange],
  );

  // eslint-disable-next-line react-hooks/purity
  const nowMsRef = useRef(Date.now());

  const monthDeals = useMemo(() => {
    // eslint-disable-next-line react-hooks/purity
    nowMsRef.current = Date.now();
    const nowMs = nowMsRef.current;

    const targetMonth =
      selectedMonth !== undefined ? selectedMonth : new Date().getMonth();
    const targetYear =
      selectedYear !== undefined ? selectedYear : new Date().getFullYear();
    const today = new Date(nowMs);

    return localDeals
      .map((deal) => {
        const rawTs =
          deal.last_activity ||
          deal.lastActivity ||
          deal.updated_at ||
          deal.updatedAt ||
          deal.createdAt ||
          deal.created_at;
        const parsedMs = rawTs ? new Date(rawTs).getTime() : nowMs;
        const agingDays = Number.isFinite(parsedMs)
          ? Math.max(0, Math.floor((nowMs - parsedMs) / 86_400_000))
          : 0;
        const normalized = normalizeDealForIntelligence(deal);
        const urgency = getCloseDateUrgency(normalized);
        const focusScore =
          (Number(deal.value) || 0) * ((Number(deal.probability) || 50) / 100) *
          (urgency === "overdue"
            ? 1.35
            : urgency === "critical" || urgency === "warning"
              ? 1.2
              : 1);
        // Open deals whose expected close month has already passed used to
        // vanish from the current month's board. Carry them forward so they
        // stay visible until someone closes or reschedules them.
        const carriedOver = isCarriedOverDeal(
          deal,
          targetMonth,
          targetYear,
          today,
        );
        return {
          ...deal,
          agingDays,
          normalized,
          urgency,
          focusScore,
          carriedOver,
        };
      })
      .filter((deal) => {
        const isClosed = ["won", "lost"].includes(deal.stage);
        if (isClosed) {
          const parsedClose = parseYearMonth(
            deal.actual_close_date || deal.updated_at || deal.created_at,
          );
          if (!parsedClose) return false;
          return (
            parsedClose.month === targetMonth && parsedClose.year === targetYear
          );
        } else {
          if (deal.carriedOver) return true;
          const parsedExpected = parseYearMonth(
            deal.expected_close_date || deal.created_at,
          );
          if (!parsedExpected) return true;
          return (
            parsedExpected.month === targetMonth &&
            parsedExpected.year === targetYear
          );
        }
      });
  }, [localDeals, selectedMonth, selectedYear]);

  const processedDeals = useMemo(() => {
    let result = monthDeals;

    switch (activeFilter) {
      case "my-deals":
        result = result.filter(
          (deal) =>
            !user?.id ||
            deal.assigned_to === user?.id ||
            deal.assigned_to === "leader",
        );
        break;
      case "high-value":
        result = result.filter((deal) => Number(deal.value) >= 1000000);
        break;
      case "at-risk":
        result = result.filter(
          (deal) => deal.agingDays > 7 && !["won", "lost"].includes(deal.stage),
        );
        break;
      case "overdue":
        result = result.filter(isOpenOverdue);
        break;
      default:
        break;
    }

    if (focusedStage) {
      result = result.filter((deal) => deal.stage === focusedStage);
    }

    return result;
  }, [monthDeals, activeFilter, focusedStage, user?.id]);

  const dealsByStage = useMemo(() => {
    const expectedTs = (d) =>
      new Date(d.expected_close_date || d.created_at || 0).getTime() || 0;
    return STAGES.reduce((acc, stageId) => {
      const stageDeals = processedDeals.filter((d) => d.stage === stageId);
      // This month's deals keep their order on top; carried-over overdue
      // deals follow, most recently due first.
      const current = stageDeals.filter((d) => !d.carriedOver);
      const carried = stageDeals
        .filter((d) => d.carriedOver)
        .sort((a, b) => expectedTs(b) - expectedTs(a));
      acc[stageId] = [...current, ...carried];
      return acc;
    }, {});
  }, [processedDeals]);

  // Render long columns in pages so hundreds of carried-over deals don't
  // slow down drag-and-drop. Slicing from the head keeps drag indexes valid.
  const [stageRenderLimit, setStageRenderLimit] = useState({});
  const getStageLimit = (stageId) =>
    stageRenderLimit[stageId] || KANBAN_PAGE_SIZE;

  const stageStats = useMemo(() => {
    const totalAllStagesValue = monthDeals.reduce(
      (sum, d) => sum + (Number(d.value) || 0),
      0,
    );

    return STAGES.reduce((acc, stageId) => {
      const stageDeals = monthDeals.filter((d) => d.stage === stageId);
      const totalValue = stageDeals.reduce(
        (sum, d) => sum + (Number(d.value) || 0),
        0,
      );
      const active = stageDeals.filter((d) => d.normalized?.isActive);
      const avgInactive =
        active.length > 0
          ? Math.round(
              active.reduce((sum, d) => sum + (d.agingDays || 0), 0) /
                active.length,
            )
          : 0;
      const atRisk = stageDeals.filter(
        (d) => d.agingDays > 7 && !["won", "lost"].includes(d.stage),
      ).length;
      const isCritical =
        !["won", "lost"].includes(stageId) &&
        (avgInactive >= 10 || atRisk >= 3);
      const isWarning =
        !["won", "lost"].includes(stageId) &&
        !isCritical &&
        (avgInactive >= 5 || atRisk >= 1);

      acc[stageId] = {
        count: stageDeals.length,
        totalValue,
        valueShare:
          totalAllStagesValue > 0
            ? Math.max(6, Math.round((totalValue / totalAllStagesValue) * 100))
            : Math.round(100 / STAGES.length),
        activeCount: active.length,
        avgInactive,
        atRisk,
        isCritical,
        isWarning,
      };
      return acc;
    }, {});
  }, [monthDeals]);

  // Keep selectedDealId valid for Spotlight view
  const activeSpotlightDeal = useMemo(() => {
    if (processedDeals.length === 0) return null;
    const found = processedDeals.find((d) => d.id === selectedDealId);
    return found || processedDeals[0];
  }, [processedDeals, selectedDealId]);

  const sortedSpotlightDeals = useMemo(() => {
    const copy = [...processedDeals];
    copy.sort((a, b) => {
      if (pinnedDealIds.includes(a.id) && !pinnedDealIds.includes(b.id))
        return -1;
      if (!pinnedDealIds.includes(a.id) && pinnedDealIds.includes(b.id))
        return 1;
      if (spotlightSort === "value")
        return (Number(b.value) || 0) - (Number(a.value) || 0);
      if (spotlightSort === "probability")
        return (Number(b.probability) || 0) - (Number(a.probability) || 0);
      if (spotlightSort === "urgency") {
        const aDays = a.normalized?.daysUntilClose ?? 999;
        const bDays = b.normalized?.daysUntilClose ?? 999;
        return aDays - bDays;
      }
      return (b.focusScore || 0) - (a.focusScore || 0);
    });
    return copy;
  }, [processedDeals, pinnedDealIds, spotlightSort]);

  const sortedTableDeals = useMemo(() => {
    const copy = [...processedDeals];
    const dir = tableSort.dir === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      if (tableSort.key === "company") {
        return (a.company || "").localeCompare(b.company || "") * dir;
      }
      if (tableSort.key === "probability") {
        return ((Number(a.probability) || 0) - (Number(b.probability) || 0)) * dir;
      }
      if (tableSort.key === "aging") {
        return ((a.agingDays || 0) - (b.agingDays || 0)) * dir;
      }
      if (tableSort.key === "stage") {
        return (STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage)) * dir;
      }
      return ((Number(a.value) || 0) - (Number(b.value) || 0)) * dir;
    });
    return copy;
  }, [processedDeals, tableSort]);

  const initiateMove = useCallback(
    (dealId, targetStage) => {
      const previousDeals = localDeals;
      const changedAt = new Date().toISOString();
      pendingMoveIdsRef.current.add(dealId);
      pendingMoveSnapshotsRef.current.set(dealId, previousDeals);
      setMoveError(null);
      setLocalDeals((prev) =>
        prev.map((d) =>
          d.id === dealId
            ? { ...d, stage: targetStage, last_activity: changedAt }
            : d,
        ),
      );

      if (targetStage === "won" || targetStage === "lost") {
        setReasonModal({ open: true, dealId, targetStage });
      } else {
        Promise.resolve(
          onUpdateDeal(dealId, {
            stage: targetStage,
            last_activity: changedAt,
          }),
        )
          .catch((error) => {
            console.error("Failed to move deal", {
              dealId,
              targetStage,
              error,
            });
            const snapshot =
              pendingMoveSnapshotsRef.current.get(dealId) || previousDeals;
            pendingMoveIdsRef.current.delete(dealId);
            pendingMoveSnapshotsRef.current.delete(dealId);
            setLocalDeals(snapshot);
            setMoveError("ย้ายดีลไม่สำเร็จ ระบบคืนดีลกลับสถานะเดิมแล้ว");
          })
          .then(() => {
            pendingMoveIdsRef.current.delete(dealId);
            pendingMoveSnapshotsRef.current.delete(dealId);
          });
      }
    },
    [localDeals, onUpdateDeal],
  );

  const handleDragStart = useCallback(() => {
    isDraggingRef.current = true;
    setIsDraggingAny(true);
    setDragTargetStage(null);
    setMoveError(null);
    document.body.style.userSelect = "none";
  }, []);

  const handleDragUpdate = useCallback((update) => {
    setDragTargetStage(update.destination?.droppableId || null);
  }, []);

  const handleDragEnd = useCallback(
    (result) => {
      isDraggingRef.current = false;
      setIsDraggingAny(false);
      setDragTargetStage(null);
      document.body.style.userSelect = "";

      if (shouldBlockBasic) {
        openPaywall(isGuestAccount ? "guest_upgrade" : "trial_ended");
        return;
      }

      const { destination, source, draggableId } = result;
      if (!destination) return;
      if (
        destination.droppableId === source.droppableId &&
        destination.index === source.index
      ) {
        return;
      }

      if (destination.droppableId === source.droppableId) {
        const stageDeals = Array.from(dealsByStage[source.droppableId] || []);
        const [removed] = stageDeals.splice(source.index, 1);
        stageDeals.splice(destination.index, 0, removed);

        setLocalDeals((prev) => {
          const cloned = [...prev];
          const fromIndex = cloned.findIndex((d) => d.id === removed.id);
          if (fromIndex !== -1) cloned.splice(fromIndex, 1);

          if (destination.index === 0) {
            const firstItem = stageDeals.find((d) => d.id !== removed.id);
            if (firstItem) {
              const targetIdx = cloned.findIndex((d) => d.id === firstItem.id);
              cloned.splice(targetIdx, 0, removed);
            } else {
              cloned.push(removed);
            }
          } else {
            const prevItem = stageDeals[destination.index - 1];
            const targetIdx = cloned.findIndex((d) => d.id === prevItem.id);
            cloned.splice(targetIdx + 1, 0, removed);
          }
          return cloned;
        });
        return;
      }

      const draggedDeal = localDeals.find(
        (deal) => String(deal.id) === String(draggableId),
      );
      if (!draggedDeal) {
        setMoveError("ไม่พบดีลที่กำลังลาก กรุณาลองใหม่อีกครั้ง");
        return;
      }

      initiateMove(draggedDeal.id, destination.droppableId);
    },
    [
      shouldBlockBasic,
      openPaywall,
      isGuestAccount,
      dealsByStage,
      initiateMove,
      localDeals,
    ],
  );

  const handleMoveDeal = useCallback(
    (dealId, direction) => {
      const deal = localDeals.find((d) => d.id === dealId);
      if (!deal) return;

      const currentIndex = STAGES.indexOf(deal.stage);
      const newIndex =
        direction === "left" ? currentIndex - 1 : currentIndex + 1;

      if (newIndex >= 0 && newIndex < STAGES.length) {
        initiateMove(dealId, STAGES[newIndex]);
      }
    },
    [localDeals, initiateMove],
  );

  // One-click reschedule for overdue deals: push the expected close date
  // forward without opening the deal.
  const handleSnoozeDeal = useCallback(
    (dealId, days = 7) => {
      const next = new Date();
      next.setDate(next.getDate() + days);
      const nextDate = toLocalISODate(next);
      const snapshot = localDeals;
      setLocalDeals((current) =>
        current.map((d) =>
          d.id === dealId ? { ...d, expected_close_date: nextDate } : d,
        ),
      );
      Promise.resolve(
        onUpdateDeal(dealId, { expected_close_date: nextDate }),
      ).catch((error) => {
        console.error("Failed to reschedule deal", { dealId, error });
        setLocalDeals(snapshot);
        setMoveError("เลื่อนวันปิดไม่สำเร็จ ระบบคืนค่าเดิมแล้ว");
      });
    },
    [localDeals, onUpdateDeal],
  );

  const submitReason = (reason, closeDate, lostReason) => {
    const isWon = reasonModal.targetStage === "won";
    const deal = deals.find((d) => d.id === reasonModal.dealId);
    const closeIsoString = closeDate
      ? new Date(closeDate + "T12:00:00").toISOString()
      : new Date().toISOString();
    const updates = {
      stage: reasonModal.targetStage,
      last_activity: new Date().toISOString(),
      actual_close_date: closeIsoString,
      lost_reason: isWon ? null : lostReason,
      metadata: {
        ...(deal?.metadata || {}),
        ...(isWon ? { win_reason: reason } : {}),
        close_reason: reason,
        closed_at: closeIsoString,
      },
    };
    Promise.resolve(onUpdateDeal(reasonModal.dealId, updates))
      .then(() => {
        pendingMoveIdsRef.current.delete(reasonModal.dealId);
        pendingMoveSnapshotsRef.current.delete(reasonModal.dealId);
      })
      .catch((error) => {
        console.error("Failed to close deal", {
          dealId: reasonModal.dealId,
          error,
        });
        const snapshot =
          pendingMoveSnapshotsRef.current.get(reasonModal.dealId) || deals;
        pendingMoveIdsRef.current.delete(reasonModal.dealId);
        pendingMoveSnapshotsRef.current.delete(reasonModal.dealId);
        setLocalDeals(snapshot);
        setMoveError("บันทึกผลปิดดีลไม่สำเร็จ ระบบคืนดีลกลับสถานะเดิมแล้ว");
      });
    setReasonModal({ open: false, dealId: null, targetStage: null });
  };

  const closeReasonModal = () => {
    const dealId = reasonModal.dealId;
    const snapshot = dealId
      ? pendingMoveSnapshotsRef.current.get(dealId)
      : null;
    if (dealId) {
      pendingMoveIdsRef.current.delete(dealId);
      pendingMoveSnapshotsRef.current.delete(dealId);
    }
    setLocalDeals(snapshot || deals);
    setReasonModal({ open: false, dealId: null, targetStage: null });
  };

  usePipelineKeyboard({
    onMoveLeft: () => selectedDealId && handleMoveDeal(selectedDealId, "left"),
    onMoveRight: () =>
      selectedDealId && handleMoveDeal(selectedDealId, "right"),
    onEscape: () => setSelectedDealId(null),
  });

  const togglePin = useCallback((dealId) => {
    setPinnedDealIds((prev) =>
      prev.includes(dealId)
        ? prev.filter((id) => id !== dealId)
        : [...prev, dealId],
    );
  }, []);

  const toggleSortColumn = (key) => {
    setTableSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "desc" ? "asc" : "desc" }
        : { key, dir: "desc" },
    );
  };

  if (deals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center bg-[#FAF9F5]/90 dark:bg-[#1A1B1F]/90 rounded-[28px] border border-black/[0.06] dark:border-white/[0.08] shadow-sm my-4 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#FEF9C3]/40 via-transparent to-amber-50/30 dark:from-[#FACC15]/5 dark:to-transparent" />
        <div className="relative z-10 max-w-md mx-auto flex flex-col items-center px-4">
          <div className="w-20 h-20 bg-[#222326] dark:bg-[#FACC15] rounded-3xl flex items-center justify-center mb-5 shadow-md">
            <Briefcase size={34} className="text-[#FACC15] dark:text-[#18181A]" />
          </div>
          <h2 className="text-2xl font-black text-[#18181A] dark:text-white tracking-tight mb-2">
            เริ่มต้นสร้าง Pipeline แรกของคุณ
          </h2>
          <p className="text-[#5C5E64] dark:text-slate-400 text-sm mb-6 leading-relaxed font-medium">
            บริหารจัดการดีลแบบครบวงจรทั้งโหมด Smart Board, โหมดโฟกัสดีล (Spotlight) และตารางวิเคราะห์อัจฉริยะ
          </p>
          <Button
            size="lg"
            onClick={() => onAddDeal?.()}
            className="bg-[#222326] hover:bg-[#111214] dark:bg-[#FACC15] dark:hover:bg-[#EAB308] text-white dark:text-[#18181A] shadow-lg shadow-black/15 px-7 py-5 rounded-full text-sm font-bold"
          >
            <Plus className="mr-2" size={18} />
            สร้างดีลแรกของคุณ
          </Button>
        </div>
      </div>
    );
  }

  const visibleKanbanStages = focusedStage ? [focusedStage] : STAGES;

  return (
    <div className="h-full flex flex-col space-y-3.5">
      {/* 1. INTERACTIVE STAGE FUNNEL RIBBON */}
      <div className="rounded-[24px] bg-[#FAF9F5] dark:bg-[#1A1B1F] border border-black/[0.06] dark:border-white/[0.08] p-3 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2 px-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5E64] dark:text-slate-400">
              สัดส่วนดีลแต่ละด่าน (Stage Flow)
            </span>
            {focusedStage && (
              <button
                type="button"
                onClick={() => setFocusedStage(null)}
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#222326] dark:bg-[#FACC15] text-white dark:text-[#18181A] cursor-pointer"
              >
                แสดงเฉพาะ: {STAGE_CONFIG[focusedStage]?.label} ✕
              </button>
            )}
          </div>
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            คลิกที่ด่านเพื่อกรองเฉพาะด่านนั้น
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {STAGES.map((stageId, idx) => {
            const cfg = STAGE_CONFIG[stageId];
            const stat = stageStats[stageId] || { count: 0, totalValue: 0 };
            const isFocused = focusedStage === stageId;
            const isEmpty = stat.count === 0;

            return (
              <button
                key={stageId}
                type="button"
                onClick={() =>
                  setFocusedStage((prev) => (prev === stageId ? null : stageId))
                }
                className={cn(
                  "group relative text-left rounded-2xl p-2.5 border transition-all cursor-pointer overflow-hidden",
                  isFocused
                    ? "bg-[#222326] text-white border-[#222326] dark:bg-[#FACC15] dark:text-[#18181A] dark:border-[#FACC15] shadow-md"
                    : isEmpty
                      ? "bg-white/50 dark:bg-white/[0.02] border-black/[0.04] dark:border-white/[0.05] opacity-65 hover:opacity-100"
                      : "bg-white dark:bg-[#1D1E22] border-black/[0.06] dark:border-white/[0.08] hover:border-[#222326]/30 dark:hover:border-[#FACC15]/40 shadow-2xs",
                )}
              >
                <div className="flex items-center justify-between gap-1.5 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: cfg.dotColor }}
                    />
                    <span
                      className={cn(
                        "text-xs font-bold truncate",
                        isFocused
                          ? "text-white dark:text-[#18181A]"
                          : "text-[#18181A] dark:text-white",
                      )}
                    >
                      { idx + 1 }. {cfg.label}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "text-[10px] font-black px-1.5 py-0.5 rounded-full tabular-nums shrink-0",
                      isFocused
                        ? "bg-[#FACC15] text-[#18181A] dark:bg-[#18181A] dark:text-[#FACC15]"
                        : stat.count > 0
                          ? "bg-[#FEF9C3] dark:bg-[#FACC15]/20 text-[#18181A] dark:text-[#FACC15]"
                          : "bg-slate-100 dark:bg-white/10 text-slate-400",
                    )}
                  >
                    {stat.count}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-1">
                  <span
                    className={cn(
                      "text-xs font-extrabold tabular-nums",
                      isFocused
                        ? "text-[#FACC15] dark:text-[#18181A]"
                        : stat.totalValue > 0
                          ? "text-[#18181A] dark:text-slate-200"
                          : "text-slate-400",
                    )}
                  >
                    {formatCompactBaht(stat.totalValue)}
                  </span>
                  {stat.avgInactive > 0 && !["won", "lost"].includes(stageId) && (
                    <span
                      className={cn(
                        "text-[10px] font-semibold",
                        isFocused
                          ? "text-white/80 dark:text-[#18181A]/75"
                          : "text-slate-400",
                      )}
                    >
                      เฉลี่ย {stat.avgInactive}ว
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. FILTER PILLS & SMART BOARD CONTROLS */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {QUICK_FILTERS.map((filter) => {
            const isActive = activeFilter === filter.id;
            const count =
              filter.id === "all"
                ? monthDeals.length
                : filter.id === "my-deals"
                  ? monthDeals.filter(
                      (d) =>
                        !user?.id ||
                        d.assigned_to === user?.id ||
                        d.assigned_to === "leader",
                    ).length
                  : filter.id === "high-value"
                    ? monthDeals.filter((d) => Number(d.value) >= 1000000)
                        .length
                    : filter.id === "overdue"
                      ? monthDeals.filter(isOpenOverdue).length
                      : monthDeals.filter(
                        (d) =>
                          d.agingDays > 7 && !["won", "lost"].includes(d.stage),
                      ).length;

            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => handleFilterChange(filter.id)}
                aria-pressed={isActive}
                aria-label={`${filter.label} ${count} ดีล`}
                className={cn(
                  "flex items-center gap-1.5 px-3.5 h-9 rounded-full text-xs font-bold transition-all whitespace-nowrap border cursor-pointer",
                  isActive
                    ? "bg-[#222326] dark:bg-[#FACC15] text-white dark:text-[#18181A] border-transparent shadow-sm"
                    : "bg-[#FAF9F5] dark:bg-[#1A1B1F] text-[#5C5E64] dark:text-slate-300 border-black/[0.08] dark:border-white/10 hover:bg-[#FEF9C3]/60 dark:hover:bg-white/10 hover:text-[#18181A] dark:hover:text-white",
                )}
              >
                <filter.icon size={13} strokeWidth={2.3} />
                <span>{filter.label}</span>
                <span
                  className={cn(
                    "text-[10px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center tabular-nums",
                    isActive
                      ? "bg-white/20 dark:bg-black/15 text-white dark:text-[#18181A]"
                      : "bg-black/[0.06] dark:bg-white/10 text-[#5C5E64] dark:text-slate-400",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}

          {onBulkDealAction &&
            activeFilter === "overdue" &&
            processedDeals.length > 0 &&
            selectedDealIds.length === 0 && (
              <button
                type="button"
                onClick={() =>
                  setSelectedDealIds(processedDeals.map((d) => d.id))
                }
                className="flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-bold bg-white dark:bg-white/[0.05] text-[#18181A] dark:text-white border border-black/[0.1] dark:border-white/15 hover:border-[#222326] dark:hover:border-[#FACC15] cursor-pointer"
              >
                <CheckSquare size={13} />
                เลือกทั้ง {processedDeals.length} ดีลเพื่อจัดการพร้อมกัน
              </button>
            )}

          {selectedDealIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedDealIds([])}
              className="flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-bold bg-[#FEF9C3] text-[#18181A] border border-[#FACC15] cursor-pointer"
            >
              <CheckSquare size={13} />
              เลือกแล้ว {selectedDealIds.length} รายการ (ล้าง)
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isDraggingAny && dragTargetStage && (
            <span className="hidden md:inline-flex items-center rounded-full bg-[#FEF9C3] dark:bg-[#FACC15]/20 px-3 py-1 text-xs font-bold text-[#18181A] dark:text-[#FACC15] border border-[#FACC15]">
              ปล่อยเพื่อย้ายไป{" "}
              {STAGE_CONFIG[dragTargetStage]?.label || dragTargetStage}
            </span>
          )}

          {viewMode === "kanban" && !focusedStage && (
            <button
              type="button"
              onClick={() => {
                setCompactEmpty((v) => !v);
                setExpandedEmptyStages([]);
              }}
              className={cn(
                "hidden md:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-bold border transition-all cursor-pointer",
                compactEmpty
                  ? "bg-[#FEF9C3] dark:bg-[#FACC15]/15 text-[#18181A] dark:text-[#FACC15] border-[#FACC15]/60"
                  : "bg-[#FAF9F5] dark:bg-[#1A1B1F] text-[#5C5E64] dark:text-slate-300 border-black/[0.08] dark:border-white/10",
              )}
              title="ย่อคอลัมน์ที่ยังไม่มีดีลอัตโนมัติ เพื่อให้เห็นดีลสำคัญเต็มหน้าจอ"
            >
              {compactEmpty ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              <span>{compactEmpty ? "ย่อด่านว่างอัตโนมัติ: เปิด" : "แสดงทุกด่านเท่ากัน"}</span>
            </button>
          )}

          {!controlledViewMode && (
            <div className="flex items-center bg-[#FAF9F5] dark:bg-[#1A1B1F] border border-black/[0.08] dark:border-white/10 rounded-full p-1 gap-1">
              <button
                type="button"
                onClick={() => handleViewModeChange("kanban")}
                aria-label="แสดงแบบคัมบัง"
                aria-pressed={viewMode === "kanban"}
                className={cn(
                  "p-1.5 rounded-full transition-all cursor-pointer",
                  viewMode === "kanban"
                    ? "bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A]"
                    : "text-slate-400 hover:text-slate-700",
                )}
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange("spotlight")}
                aria-label="แสดงแบบโฟกัสดีล"
                aria-pressed={viewMode === "spotlight"}
                className={cn(
                  "p-1.5 rounded-full transition-all cursor-pointer",
                  viewMode === "spotlight"
                    ? "bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A]"
                    : "text-slate-400 hover:text-slate-700",
                )}
              >
                <Columns3 size={14} />
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange("list")}
                aria-label="แสดงแบบรายการ"
                aria-pressed={viewMode === "list"}
                className={cn(
                  "p-1.5 rounded-full transition-all cursor-pointer",
                  viewMode === "list"
                    ? "bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A]"
                    : "text-slate-400 hover:text-slate-700",
                )}
              >
                <List size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* FLOATING BATCH ACTION BAR */}
      <AnimatePresence>
        {selectedDealIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.96 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] bg-[#222326] text-white border border-white/15 px-5 py-3 rounded-full shadow-2xl flex items-center gap-3 text-xs font-bold flex-wrap"
          >
            <span className="px-2.5 py-1 rounded-full bg-[#FACC15] text-[#18181A] font-black">
              เลือก {selectedDealIds.length} ดีล
            </span>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-white/60 text-[11px]">ย้ายไป:</span>
              {STAGES.map((sId) => (
                <button
                  key={sId}
                  type="button"
                  onClick={() => {
                    selectedDealIds.forEach((id) =>
                      onUpdateDeal(id, { stage: sId }),
                    );
                    setSelectedDealIds([]);
                  }}
                  className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-[#FACC15] hover:text-[#18181A] transition-colors text-[11px] font-bold cursor-pointer"
                >
                  {STAGE_CONFIG[sId].label}
                </button>
              ))}
            </div>

            {onBulkDealAction && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-white/60 text-[11px]">จัดการ:</span>
                <button
                  type="button"
                  onClick={() => setBulkAction("next_step")}
                  className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-[#FACC15] hover:text-[#18181A] transition-colors text-[11px] font-bold cursor-pointer"
                >
                  ตั้งขั้นตอนถัดไป
                </button>
                <button
                  type="button"
                  onClick={() => setBulkAction("reschedule")}
                  className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-[#FACC15] hover:text-[#18181A] transition-colors text-[11px] font-bold cursor-pointer"
                >
                  เลื่อนวันปิด
                </button>
                <button
                  type="button"
                  onClick={() => setBulkAction("lost")}
                  className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-rose-500 transition-colors text-[11px] font-bold cursor-pointer"
                >
                  ปิดเป็น lost
                </button>
              </div>
            )}

            {onDeleteDeals && (
              <button
                type="button"
                aria-label="ลบดีลที่เลือก"
                onClick={async () => {
                  const confirmed = window.confirm(
                    `ลบ ${selectedDealIds.length} ดีลที่เลือกใช่หรือไม่? การดำเนินการนี้ย้อนกลับไม่ได้`,
                  );
                  if (!confirmed) return;
                  await onDeleteDeals(selectedDealIds);
                  setSelectedDealIds([]);
                }}
                className="px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-500 transition-colors text-[11px] font-bold cursor-pointer"
              >
                ลบที่เลือก
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedDealIds([])}
              className="text-white/60 hover:text-white text-[11px] font-semibold underline cursor-pointer"
            >
              ยกเลิก
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {onBulkDealAction && (
        <BulkDealActionsDialog
          open={!!bulkAction}
          action={bulkAction}
          deals={localDeals.filter((d) => selectedDealIds.includes(d.id))}
          progress={bulkProgress}
          onClose={() => setBulkAction(null)}
          onConfirm={async (payload) => {
            const targets = localDeals.filter((d) =>
              selectedDealIds.includes(d.id),
            );
            const result = await onBulkDealAction({
              deals: targets,
              action: bulkAction,
              payload,
            });
            setBulkAction(null);
            if (!result) return;
            // Keep failed deals selected so they can be retried
            const failedIds = new Set(
              (result.failed || []).map((f) => f.item?.id),
            );
            setSelectedDealIds((prev) => prev.filter((id) => failedIds.has(id)));
          }}
        />
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODE A: SPOTLIGHT SPLIT-VIEW WORKBENCH ("โฟกัสดีล" - Master / Detail)
      ═══════════════════════════════════════════════════════════════════════ */}
      {viewMode === "spotlight" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column: Ranked Deal Queue (5 cols) */}
          <div className="lg:col-span-5 rounded-[26px] bg-[#FAF9F5] dark:bg-[#1A1B1F] border border-black/[0.06] dark:border-white/[0.08] p-4 shadow-xs flex flex-col max-h-[680px]">
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-black/[0.06] dark:border-white/[0.08] flex-wrap">
              <div>
                <h3 className="text-sm font-black text-[#18181A] dark:text-white flex items-center gap-1.5">
                  <Target size={15} className="text-[#92400E] dark:text-[#FACC15]" />
                  คิวดีลสำคัญ ({sortedSpotlightDeals.length})
                </h3>
                <p className="text-[11px] text-[#5C5E64] dark:text-slate-400">
                  เลือกดีลด้านซ้ายเพื่อบริหารจัดการแบบเจาะลึกด้านขวา
                </p>
              </div>

              <div className="flex items-center gap-1 bg-white dark:bg-[#1D1E22] p-1 rounded-full border border-black/[0.06] dark:border-white/10">
                {[
                  { id: "focus", label: "AI Focus" },
                  { id: "value", label: "มูลค่า" },
                  { id: "probability", label: "% ชนะ" },
                  { id: "urgency", label: "ด่วนสุด" },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSpotlightSort(s.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors cursor-pointer",
                      spotlightSort === s.id
                        ? "bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A]"
                        : "text-slate-500 hover:text-[#18181A] dark:hover:text-white",
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {sortedSpotlightDeals.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-sm">
                ไม่พบดีลตามตัวกรองที่เลือก
              </div>
            ) : (
              <div className="space-y-2 overflow-y-auto pr-1 custom-scrollbar-thin">
                {sortedSpotlightDeals.map((deal, index) => {
                  const stage = STAGE_CONFIG[deal.stage] || STAGE_CONFIG.lead;
                  const isCurrent = activeSpotlightDeal?.id === deal.id;
                  const isOverdue = deal.urgency === "overdue";

                  return (
                    <button
                      key={deal.id}
                      type="button"
                      onClick={() => setSelectedDealId(deal.id)}
                      className={cn(
                        "w-full text-left p-3.5 rounded-[20px] border transition-all cursor-pointer flex items-start justify-between gap-3",
                        isCurrent
                          ? "bg-[#222326] text-white border-[#222326] dark:bg-[#FACC15] dark:text-[#18181A] dark:border-[#FACC15] shadow-md"
                          : "bg-white dark:bg-[#1D1E22] border-black/[0.06] dark:border-white/[0.08] hover:border-[#222326]/30 dark:hover:border-[#FACC15]/40",
                      )}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={cn(
                            "w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 mt-0.5",
                            isCurrent
                              ? "bg-[#FACC15] text-[#18181A] dark:bg-[#18181A] dark:text-[#FACC15]"
                              : "bg-[#FEF9C3] dark:bg-white/10 text-[#18181A] dark:text-white",
                          )}
                        >
                          #{index + 1}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={cn(
                                "text-[11px] font-bold truncate",
                                isCurrent
                                  ? "text-white/75 dark:text-[#18181A]/75"
                                  : "text-[#5C5E64] dark:text-slate-400",
                              )}
                            >
                              {deal.company || "ไม่ระบุบริษัท"}
                            </span>
                            {isOverdue && (
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-rose-500 text-white">
                                เลยกำหนด
                              </span>
                            )}
                          </div>
                          <p
                            className={cn(
                              "text-sm font-extrabold truncate mt-0.5",
                              isCurrent
                                ? "text-white dark:text-[#18181A]"
                                : "text-[#18181A] dark:text-white",
                            )}
                          >
                            {deal.title}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full",
                                isCurrent
                                  ? "bg-white/15 text-white dark:bg-black/15 dark:text-[#18181A]"
                                  : stage.badgeCls,
                              )}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: stage.dotColor }}
                              />
                              {stage.label}
                            </span>
                            <span
                              className={cn(
                                "text-[11px] font-bold tabular-nums",
                                isCurrent
                                  ? "text-[#FACC15] dark:text-[#18181A]"
                                  : "text-slate-500 dark:text-slate-400",
                              )}
                            >
                              โอกาส {deal.probability || 0}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={cn(
                            "text-sm font-black tabular-nums",
                            isCurrent
                              ? "text-[#FACC15] dark:text-[#18181A]"
                              : "text-[#18181A] dark:text-white",
                          )}
                        >
                          {formatCompactBaht(deal.value)}
                        </p>
                        <p
                          className={cn(
                            "text-[10px] font-semibold mt-1",
                            isCurrent
                              ? "text-white/65 dark:text-[#18181A]/65"
                              : "text-slate-400",
                          )}
                        >
                          {deal.normalized?.daysUntilClose !== null &&
                          deal.normalized?.daysUntilClose !== undefined
                            ? deal.normalized.daysUntilClose < 0
                              ? `เกิน ${Math.abs(deal.normalized.daysUntilClose)} วัน`
                              : `อีก ${deal.normalized.daysUntilClose} วัน`
                            : `นิ่ง ${deal.agingDays} วัน`}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Live Interactive Deal Cockpit (7 cols) */}
          <div className="lg:col-span-7">
            {activeSpotlightDeal ? (
              <div className="rounded-[28px] bg-[#FAF9F5] dark:bg-[#1A1B1F] border border-black/[0.06] dark:border-white/[0.08] p-6 shadow-sm space-y-6">
                {/* Cockpit Top Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-3 py-1 rounded-full bg-[#222326] text-[#FACC15] dark:bg-[#FACC15] dark:text-[#18181A] text-xs font-black">
                        {activeSpotlightDeal.company || "ไม่ระบุบริษัท"}
                      </span>
                      <span
                        className={cn(
                          "px-2.5 py-1 rounded-full text-xs font-bold border",
                          STAGE_CONFIG[activeSpotlightDeal.stage]?.badgeCls,
                        )}
                      >
                        {STAGE_CONFIG[activeSpotlightDeal.stage]?.label}
                      </span>
                      {activeSpotlightDeal.contact && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C5E64] dark:text-slate-400 bg-white dark:bg-white/5 px-2.5 py-1 rounded-full border border-black/[0.06] dark:border-white/10">
                          <User size={12} /> {activeSpotlightDeal.contact}
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl md:text-2xl font-black text-[#18181A] dark:text-white tracking-tight">
                      {activeSpotlightDeal.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setAiModalDeal(activeSpotlightDeal)}
                      className="h-10 px-4 rounded-full bg-[#FEF9C3] hover:bg-[#FACC15] text-[#18181A] border border-[#FACC15] text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Sparkles size={14} /> ร่างข้อความติดตาม (AI)
                    </button>
                    <button
                      type="button"
                      onClick={() => onDealClick?.(activeSpotlightDeal)}
                      className="h-10 px-4 rounded-full bg-[#222326] hover:bg-[#18181A] dark:bg-white dark:hover:bg-slate-100 text-white dark:text-[#18181A] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye size={14} /> เปิดแผงจัดการเต็มรูปแบบ
                    </button>
                  </div>
                </div>

                {/* Interactive 6-Stage Stepper */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#5C5E64] dark:text-slate-400">
                      เปลี่ยนขั้นตอนดีลในคลิกเดียว (Interactive Stage Stepper)
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      คลิกด่านที่ต้องการเพื่อย้ายทันที
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                    {STAGES.map((sId, idx) => {
                      const sCfg = STAGE_CONFIG[sId];
                      const currentIdx = STAGES.indexOf(activeSpotlightDeal.stage);
                      const isCurrent = activeSpotlightDeal.stage === sId;
                      const isPassed = idx < currentIdx && activeSpotlightDeal.stage !== "lost";

                      return (
                        <button
                          key={sId}
                          type="button"
                          onClick={() => {
                            if (!isCurrent) {
                              initiateMove(activeSpotlightDeal.id, sId);
                            }
                          }}
                          className={cn(
                            "p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5",
                            isCurrent
                              ? "bg-[#222326] text-white border-[#222326] dark:bg-[#FACC15] dark:text-[#18181A] dark:border-[#FACC15] shadow-md scale-[1.02]"
                              : isPassed
                                ? "bg-[#FEF9C3]/60 dark:bg-[#FACC15]/10 border-[#FACC15]/40 text-[#18181A] dark:text-[#FACC15]"
                                : "bg-white dark:bg-[#1D1E22] border-black/[0.06] dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-[#222326]/40",
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black opacity-65">
                              STEP {idx + 1}
                            </span>
                            {isCurrent && (
                              <CheckCircle2 size={13} className="text-[#FACC15] dark:text-[#18181A]" />
                            )}
                          </div>
                          <span className="text-xs font-bold truncate">
                            {sCfg.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3 Key Metrics + Quick Probability Tuner */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="p-4 rounded-[22px] bg-white dark:bg-[#1D1E22] border border-black/[0.06] dark:border-white/10">
                    <p className="text-[11px] font-bold text-slate-400 uppercase">
                      มูลค่าดีลรวม
                    </p>
                    <p className="number-display text-2xl text-[#18181A] dark:text-white mt-1">
                      {formatCurrency(activeSpotlightDeal.value)}
                    </p>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold mt-1">
                      Weighted:{" "}
                      {formatCurrency(
                        (Number(activeSpotlightDeal.value) || 0) *
                          ((Number(activeSpotlightDeal.probability) || 0) / 100),
                      )}
                    </p>
                  </div>

                  <div className="p-4 rounded-[22px] bg-white dark:bg-[#1D1E22] border border-black/[0.06] dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold text-slate-400 uppercase">
                        โอกาสชนะ (Win %)
                      </p>
                      <span className="text-sm font-black text-[#92400E] dark:text-[#FACC15]">
                        {activeSpotlightDeal.probability || 0}%
                      </span>
                    </div>
                    <div className="flex items-center gap-1 mt-2.5 flex-wrap">
                      {[20, 40, 60, 80, 95].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => {
                            setLocalDeals((prev) =>
                              prev.map((d) =>
                                d.id === activeSpotlightDeal.id
                                  ? { ...d, probability: pct }
                                  : d,
                              ),
                            );
                            onUpdateDeal(activeSpotlightDeal.id, {
                              probability: pct,
                            });
                          }}
                          className={cn(
                            "flex-1 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer",
                            Number(activeSpotlightDeal.probability) === pct
                              ? "bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A] border-transparent"
                              : "bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-black/[0.06] dark:border-white/10 hover:bg-[#FEF9C3]",
                          )}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-[22px] bg-white dark:bg-[#1D1E22] border border-black/[0.06] dark:border-white/10">
                    <p className="text-[11px] font-bold text-slate-400 uppercase">
                      กำหนดปิด & ความเคลื่อนไหว
                    </p>
                    <p className="text-base font-black text-[#18181A] dark:text-white mt-1 flex items-center gap-1.5">
                      <Calendar size={15} className="text-[#92400E] dark:text-[#FACC15]" />
                      {activeSpotlightDeal.expected_close_date
                        ? new Date(
                            activeSpotlightDeal.expected_close_date,
                          ).toLocaleDateString("th-TH", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "ยังไม่ระบุวันปิด"}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                      อัปเดตล่าสุด {activeSpotlightDeal.agingDays} วันที่แล้ว
                    </p>
                  </div>
                </div>

                {/* Stage Action Playbook */}
                <div className="p-5 rounded-[24px] bg-[#FEF9C3]/55 dark:bg-[#1D1E22] border border-[#FACC15]/50 dark:border-[#FACC15]/25 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-[#222326] text-[#FACC15] dark:bg-[#FACC15] dark:text-[#18181A] flex items-center justify-center">
                        <Zap size={13} />
                      </div>
                      <div>
                        <h4 className="text-xs font-black text-[#18181A] dark:text-white">
                          แนวทางปฏิบัติสำหรับด่าน &ldquo;{STAGE_CONFIG[activeSpotlightDeal.stage]?.label}&rdquo;
                        </h4>
                        <p className="text-[11px] text-[#713F12] dark:text-slate-400">
                          {STAGE_CONFIG[activeSpotlightDeal.stage]?.shortDesc}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDealClick?.(activeSpotlightDeal)}
                      className="text-xs font-bold text-[#18181A] dark:text-[#FACC15] underline underline-offset-4 cursor-pointer"
                    >
                      บันทึกกิจกรรม / เช็คลิสต์ →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
                    {(STAGE_CONFIG[activeSpotlightDeal.stage]?.playbook || []).map(
                      (step, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-2xl bg-white/90 dark:bg-black/20 border border-black/[0.06] dark:border-white/10 flex items-start gap-2.5"
                        >
                          <span className="w-5 h-5 rounded-full bg-[#222326] text-[#FACC15] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <p className="text-xs font-semibold text-[#18181A] dark:text-slate-200 leading-relaxed">
                            {step}
                          </p>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODE B: MATRIX TABLE VIEW ("ตารางวิเคราะห์" - Sortable + Inline Stage)
      ═══════════════════════════════════════════════════════════════════════ */}
      {viewMode === "list" && (
        <div className="hidden md:block overflow-hidden rounded-[26px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FAF9F5] dark:bg-[#1A1B1F] shadow-xs">
          {sortedTableDeals.length === 0 ? (
            <div className="py-20 text-center">
              <div className="w-16 h-16 bg-slate-100 dark:bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Filter size={24} className="text-slate-300 dark:text-slate-600" />
              </div>
              <p className="text-slate-400 text-sm font-medium">
                ไม่พบดีลที่ตรงกับเงื่อนไข
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-white/70 dark:bg-white/[0.03] border-b border-black/[0.06] dark:border-white/10">
                    <th className="w-10 px-4 py-3.5 text-center">
                      <input
                        type="checkbox"
                        aria-label="เลือกดีลทั้งหมด"
                        checked={
                          sortedTableDeals.length > 0 &&
                          selectedDealIds.length === sortedTableDeals.length
                        }
                        onChange={(e) =>
                          setSelectedDealIds(
                            e.target.checked
                              ? sortedTableDeals.map((d) => d.id)
                              : [],
                          )
                        }
                        className="rounded border-slate-300 accent-[#222326] dark:accent-[#FACC15] cursor-pointer"
                      />
                    </th>
                    <th className="text-left px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSortColumn("company")}
                        className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider hover:text-[#18181A] dark:hover:text-white cursor-pointer"
                      >
                        <span>บริษัท / ดีล</span>
                        <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="text-left px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSortColumn("stage")}
                        className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider hover:text-[#18181A] dark:hover:text-white cursor-pointer"
                      >
                        <span>ขั้นตอน (เปลี่ยนด่วน)</span>
                        <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="text-right px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSortColumn("value")}
                        className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider hover:text-[#18181A] dark:hover:text-white cursor-pointer ml-auto"
                      >
                        <span>มูลค่า / Weighted</span>
                        <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="text-center px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSortColumn("probability")}
                        className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider hover:text-[#18181A] dark:hover:text-white cursor-pointer mx-auto"
                      >
                        <span>โอกาสชนะ</span>
                        <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="text-center px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSortColumn("aging")}
                        className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider hover:text-[#18181A] dark:hover:text-white cursor-pointer mx-auto"
                      >
                        <span>สถานะ / ความเคลื่อนไหว</span>
                        <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="text-right px-5 py-3.5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      จัดการ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                  {sortedTableDeals.map((deal) => {
                    const stage = STAGE_CONFIG[deal.stage] || STAGE_CONFIG.lead;
                    const isStagnant =
                      deal.agingDays > 7 && !["won", "lost"].includes(deal.stage);
                    const isChecked = selectedDealIds.includes(deal.id);
                    const weightedVal =
                      (Number(deal.value) || 0) *
                      ((Number(deal.probability) || 0) / 100);

                    return (
                      <tr
                        key={deal.id}
                        onClick={() => onDealClick(deal)}
                        className={cn(
                          "hover:bg-[#FEF9C3]/40 dark:hover:bg-white/[0.04] cursor-pointer transition-colors group",
                          isStagnant && "bg-rose-50/25 dark:bg-rose-950/15",
                          isChecked && "bg-[#FEF9C3]/60 dark:bg-[#FACC15]/10",
                        )}
                      >
                        <td
                          className="px-4 py-3.5 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              setSelectedDealIds((prev) =>
                                e.target.checked
                                  ? [...prev, deal.id]
                                  : prev.filter((id) => id !== deal.id),
                              );
                            }}
                            className="rounded border-slate-300 accent-[#222326] dark:accent-[#FACC15] cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-9 h-9 rounded-2xl flex items-center justify-center text-xs font-black text-white shrink-0"
                              style={{ backgroundColor: stage.dotColor }}
                            >
                              {(deal.company || "D").charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-[#18181A] dark:text-white group-hover:text-[#92400E] dark:group-hover:text-[#FACC15] transition-colors truncate max-w-[240px]">
                                {deal.company || "—"}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                                {deal.title}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td
                          className="px-4 py-3.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label={`เปลี่ยนขั้นตอนของ ${deal.title}`}
                            value={deal.stage}
                            onChange={(e) => initiateMove(deal.id, e.target.value)}
                            className={cn(
                              "h-8 px-3 rounded-full text-xs font-bold border outline-none cursor-pointer transition-colors",
                              stage.badgeCls,
                            )}
                          >
                            {STAGES.map((sId) => (
                              <option
                                key={sId}
                                value={sId}
                                className="bg-white dark:bg-[#1D1E22] text-[#18181A] dark:text-white"
                              >
                                {STAGE_CONFIG[sId].label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          <p className="font-black text-[#18181A] dark:text-white text-sm">
                            {formatCurrency(deal.value)}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-400">
                            คาดการณ์ {formatCompactBaht(weightedVal)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            <span
                              className={cn(
                                "text-xs font-black tabular-nums",
                                deal.probability >= 70
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : deal.probability >= 40
                                    ? "text-[#92400E] dark:text-[#FACC15]"
                                    : "text-slate-400",
                              )}
                            >
                              {deal.probability ?? 0}%
                            </span>
                            <div className="w-16 h-1.5 bg-black/[0.06] dark:bg-white/10 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${deal.probability || 0}%`,
                                  backgroundColor:
                                    deal.probability >= 70
                                      ? "#10b981"
                                      : deal.probability >= 40
                                        ? "#EAB308"
                                        : "#94a3b8",
                                }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full tabular-nums",
                              isStagnant
                                ? "bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300"
                                : "bg-black/[0.05] dark:bg-white/10 text-[#5C5E64] dark:text-slate-300",
                            )}
                          >
                            {isStagnant && <Clock size={11} />}
                            {deal.agingDays === 0
                              ? "อัปเดตวันนี้"
                              : `${deal.agingDays} วัน`}
                          </span>
                        </td>
                        <td
                          className="px-5 py-3.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setAiModalDeal(deal)}
                              title="ร่างข้อความติดตามด้วย AI"
                              className="h-8 px-2.5 rounded-full bg-[#FEF9C3] hover:bg-[#FACC15] text-[#18181A] text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Sparkles size={12} /> AI
                            </button>
                            <button
                              type="button"
                              onClick={() => onDealClick(deal)}
                              className="h-8 px-3 rounded-full bg-[#222326] hover:bg-[#18181A] dark:bg-white/10 dark:hover:bg-white/20 text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Eye size={12} /> เปิดดู
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          MODE C: ADAPTIVE SMART KANBAN BOARD ("บอร์ดอัจฉริยะ")
      ═══════════════════════════════════════════════════════════════════════ */}
      {viewMode === "kanban" && (
        <div className="hidden md:block relative">
          <DragDropContext
            onDragStart={handleDragStart}
            onDragUpdate={handleDragUpdate}
            onDragEnd={handleDragEnd}
          >
            <div
              ref={scrollRef}
              className="flex-1 min-h-[540px] relative overflow-x-auto overflow-y-hidden custom-scrollbar-horizontal"
            >
              <div className="flex gap-3.5 h-full pb-4 min-w-full">
                {visibleKanbanStages.map((stageId) => {
                  const stage = STAGE_CONFIG[stageId];
                  const stageDeals = dealsByStage[stageId] || [];
                  const {
                    totalValue,
                    activeCount,
                    avgInactive,
                    isCritical,
                    isWarning,
                  } = stageStats[stageId] || {
                    totalValue: 0,
                    activeCount: 0,
                    avgInactive: 0,
                    isCritical: false,
                    isWarning: false,
                  };

                  const isCollapsedRail =
                    compactEmpty &&
                    !focusedStage &&
                    !isDraggingAny &&
                    stageDeals.length === 0 &&
                    !expandedEmptyStages.includes(stageId);

                  return (
                    <Droppable
                      droppableId={stageId}
                      direction="vertical"
                      key={stageId}
                    >
                      {(provided, snapshot) => {
                        if (isCollapsedRail && !snapshot.isDraggingOver) {
                          return (
                            <div
                              {...provided.droppableProps}
                              ref={provided.innerRef}
                              onClick={() =>
                                setExpandedEmptyStages((prev) => [
                                  ...prev,
                                  stageId,
                                ])
                              }
                              title={`คลิกเพื่อขยายด่าน ${stage.label}`}
                              className="w-[62px] shrink-0 rounded-[24px] bg-[#FAF9F5]/80 dark:bg-[#1A1B1F]/80 border border-dashed border-black/[0.12] dark:border-white/10 hover:border-[#222326] dark:hover:border-[#FACC15] hover:bg-[#FEF9C3]/35 transition-all cursor-pointer flex flex-col items-center justify-between py-4 px-2 select-none group"
                            >
                              <div className="flex flex-col items-center gap-2">
                                <div
                                  className="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-xs"
                                  style={{ backgroundColor: stage.dotColor }}
                                >
                                  {stage.icon}
                                </div>
                                <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-black/[0.06] dark:bg-white/10 text-slate-500">
                                  0
                                </span>
                              </div>

                              <div className="my-6 [writing-mode:vertical-rl] rotate-180 text-xs font-extrabold tracking-wider text-[#5C5E64] dark:text-slate-400 group-hover:text-[#18181A] dark:group-hover:text-white">
                                {stage.label} (ว่าง)
                              </div>

                              <div className="w-7 h-7 rounded-full bg-white dark:bg-white/10 border border-black/[0.08] flex items-center justify-center text-slate-400 group-hover:text-[#18181A] dark:group-hover:text-[#FACC15]">
                                <Plus size={13} />
                              </div>
                              <div className="hidden">{provided.placeholder}</div>
                            </div>
                          );
                        }

                        return (
                          <div
                            {...provided.droppableProps}
                            ref={provided.innerRef}
                            className={cn(
                              "flex-1 min-w-[295px] max-w-[420px] flex flex-col h-full rounded-[26px] border overflow-hidden bg-[#FAF9F5] dark:bg-[#1A1B1F] shadow-xs",
                              snapshot.isDraggingOver
                                ? `ring-2 ${stage.dragOverClass} bg-[#FEF9C3]/30 dark:bg-[#FACC15]/10`
                                : isCritical
                                  ? "border-rose-300/80 dark:border-rose-800/50"
                                  : isWarning
                                    ? "border-amber-300/80 dark:border-amber-700/50"
                                    : "border-black/[0.07] dark:border-white/[0.08]",
                            )}
                          >
                            {/* Top stage accent bar */}
                            <div
                              className="h-1.5 w-full"
                              style={{ backgroundColor: stage.dotColor }}
                            />

                            {/* Column Header */}
                            <div className="px-4 pt-3.5 pb-3 border-b border-black/[0.06] dark:border-white/[0.06] bg-white/60 dark:bg-white/[0.02]">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className="w-8 h-8 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-xs"
                                    style={{ backgroundColor: stage.dotColor }}
                                  >
                                    {stage.icon}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <h3 className="text-sm font-black text-[#18181A] dark:text-white truncate">
                                        {stage.label}
                                      </h3>
                                      <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A] tabular-nums">
                                        {stageDeals.length}
                                      </span>
                                    </div>
                                    <p className="text-xs font-extrabold text-[#5C5E64] dark:text-slate-300 tabular-nums mt-0.5">
                                      {formatCurrency(totalValue)}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1">
                                  {stageDeals.length === 0 &&
                                    compactEmpty &&
                                    expandedEmptyStages.includes(stageId) && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedEmptyStages((prev) =>
                                            prev.filter((id) => id !== stageId),
                                          )
                                        }
                                        className="h-7 px-2 rounded-full text-[10px] font-bold text-slate-400 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                      >
                                        ย่อเก็บ
                                      </button>
                                    )}
                                  {!["won", "lost"].includes(stageId) &&
                                    activeCount > 0 && (
                                      <span
                                        className={cn(
                                          "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold",
                                          isCritical
                                            ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                                            : isWarning
                                              ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                                              : "bg-black/[0.05] dark:bg-white/10 text-slate-500 dark:text-slate-400",
                                        )}
                                      >
                                        <Clock size={10} />
                                        {avgInactive}ว
                                      </span>
                                    )}
                                </div>
                              </div>
                            </div>

                            {/* Column Cards List */}
                            <div className="flex-1 min-h-[220px] overflow-y-auto p-3 space-y-2.5 custom-scrollbar-thin">
                              <InnerList
                                deals={stageDeals.slice(0, getStageLimit(stageId))}
                                stageColor={stage.dotColor}
                                selectedDealId={selectedDealId}
                                pinnedDealIds={pinnedDealIds}
                                STAGES={STAGES}
                                setSelectedDealId={setSelectedDealId}
                                onDealClick={onDealClick}
                                togglePin={togglePin}
                                handleMoveDeal={handleMoveDeal}
                                onSnooze={handleSnoozeDeal}
                                onOpenAi={setAiModalDeal}
                                isDraggingAny={isDraggingAny}
                              />
                              {provided.placeholder}
                              {stageDeals.length > getStageLimit(stageId) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setStageRenderLimit((prev) => ({
                                      ...prev,
                                      [stageId]:
                                        getStageLimit(stageId) + KANBAN_PAGE_SIZE,
                                    }))
                                  }
                                  className="w-full py-2 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/10 text-[11px] font-bold text-[#5C5E64] dark:text-slate-300 transition-colors cursor-pointer"
                                >
                                  แสดงเพิ่ม (อีก{" "}
                                  {stageDeals.length - getStageLimit(stageId)} ดีล)
                                </button>
                              )}
                              {stageDeals.length === 0 &&
                                !snapshot.isDraggingOver && (
                                  <div className="h-36 border border-dashed border-black/[0.1] dark:border-white/10 rounded-[20px] flex flex-col items-center justify-center text-slate-400 gap-2 bg-white/40 dark:bg-white/[0.01]">
                                    <p className="text-xs font-semibold">
                                      ยังไม่มีดีลในด่าน &ldquo;{stage.label}&rdquo;
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => onAddDeal?.()}
                                      className="px-3 py-1.5 rounded-full bg-white dark:bg-white/10 border border-black/[0.08] text-[11px] font-bold text-[#18181A] dark:text-white hover:bg-[#FEF9C3] transition-colors cursor-pointer inline-flex items-center gap-1"
                                    >
                                      <Plus size={12} /> เพิ่มดีลใหม่
                                    </button>
                                  </div>
                                )}
                            </div>
                          </div>
                        );
                      }}
                    </Droppable>
                  );
                })}
              </div>
            </div>
          </DragDropContext>
        </div>
      )}

      {/* MOBILE LIST VIEW */}
      <div className="block md:hidden space-y-4">
        {STAGES.map((stageId) => {
          const stage = STAGE_CONFIG[stageId];
          const stageDeals = dealsByStage[stageId] || [];
          if (stageDeals.length === 0) return null;

          return (
            <div
              key={stageId}
              className="bg-[#FAF9F5] dark:bg-[#1A1B1F] rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden shadow-xs"
            >
              <div className="px-4 py-3 border-b border-black/[0.06] dark:border-white/5 flex items-center justify-between bg-white/60 dark:bg-white/[0.02]">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-7 h-7 rounded-xl flex items-center justify-center text-white shadow-xs shrink-0"
                    style={{ backgroundColor: stage.dotColor }}
                  >
                    {stage.icon}
                  </div>
                  <h3 className="text-sm font-bold text-[#18181A] dark:text-white">
                    {stage.label}
                  </h3>
                </div>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A]">
                  {stageDeals.length} ดีล
                </span>
              </div>
              <div className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                {stageDeals.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => onDealClick(deal)}
                    className="p-4 hover:bg-[#FEF9C3]/30 dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-[#18181A] dark:text-white truncate">
                          {deal.company || "—"}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {deal.title}
                        </p>
                        {!["won", "lost"].includes(deal.stage) && (
                          <p className="text-[11px] truncate mt-1">
                            {isOpenOverdue(deal) && (
                              <span className="font-bold text-rose-600 dark:text-rose-400 mr-1.5">
                                เลยกำหนด
                              </span>
                            )}
                            <span
                              className={
                                deal.next_step
                                  ? "font-semibold text-[#5C5E64] dark:text-slate-300"
                                  : "italic text-slate-400"
                              }
                            >
                              {deal.next_step || "ยังไม่มีขั้นตอนถัดไป"}
                            </span>
                          </p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-black text-[#18181A] dark:text-white tabular-nums">
                          {formatCurrency(deal.value)}
                        </p>
                        <p className="text-xs font-bold text-[#92400E] dark:text-[#FACC15] mt-0.5 tabular-nums">
                          {deal.probability ?? 0}% โอกาส
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {moveError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
        >
          <span>{moveError}</span>
          <button
            type="button"
            onClick={() => setMoveError(null)}
            className="text-xs underline underline-offset-2 cursor-pointer"
          >
            ปิด
          </button>
        </div>
      )}

      <AIFollowUpModal
        open={!!aiModalDeal}
        onOpenChange={(v) => !v && setAiModalDeal(null)}
        deal={aiModalDeal}
      />

      <WinLossModal
        open={reasonModal.open}
        targetStage={reasonModal.targetStage}
        onClose={closeReasonModal}
        onConfirm={submitReason}
      />
    </div>
  );
}

const InnerList = memo(
  ({
    deals,
    stageColor,
    selectedDealId,
    pinnedDealIds,
    STAGES,
    setSelectedDealId,
    onDealClick,
    togglePin,
    handleMoveDeal,
    onSnooze,
    onOpenAi,
    isDraggingAny,
  }) => {
    return (
      <>
        {deals.map((deal, index) => {
          const stageIdx = STAGES.indexOf(deal.stage);
          const nextStageId =
            stageIdx >= 0 && stageIdx < STAGES.length - 1
              ? STAGES[stageIdx + 1]
              : null;

          return (
            <Draggable
              key={deal.id}
              draggableId={String(deal.id)}
              index={index}
            >
              {(dragProvided, dragSnapshot) => (
                <DealCard
                  ref={dragProvided.innerRef}
                  draggableProps={dragProvided.draggableProps}
                  dragHandleProps={dragProvided.dragHandleProps}
                  isDragging={dragSnapshot.isDragging}
                  isDraggingAny={isDraggingAny}
                  deal={deal}
                  isSelected={selectedDealId === deal.id}
                  isPinned={pinnedDealIds.includes(deal.id)}
                  canMoveLeft={stageIdx > 0}
                  canMoveRight={stageIdx < STAGES.length - 1}
                  nextStageLabel={
                    nextStageId ? STAGE_CONFIG[nextStageId]?.label : null
                  }
                  onSelect={setSelectedDealId}
                  onClick={onDealClick}
                  onPin={togglePin}
                  onMove={handleMoveDeal}
                  onSnooze={onSnooze}
                  onOpenAi={onOpenAi}
                  stageColor={stageColor}
                />
              )}
            </Draggable>
          );
        })}
      </>
    );
  },
);
InnerList.displayName = "InnerList";

const DealCard = memo(
  forwardRef(function DealCard(
    {
      deal,
      isSelected,
      isPinned,
      isDragging,
      canMoveLeft,
      canMoveRight,
      nextStageLabel,
      onSelect,
      onClick,
      onPin,
      onMove,
      onSnooze,
      onOpenAi,
      stageColor,
      draggableProps,
      dragHandleProps,
    },
    ref,
  ) {
    const normalized = useMemo(
      () => deal.normalized || normalizeDealForIntelligence(deal),
      [deal],
    );
    const urgency = deal.urgency || getCloseDateUrgency(normalized);
    const isClosed = ["won", "lost"].includes(deal.stage);
    const isOverdue = !isClosed && (urgency === "overdue" || deal.carriedOver);
    const overdueDays =
      normalized.daysUntilClose !== null &&
      normalized.daysUntilClose !== undefined &&
      normalized.daysUntilClose < 0
        ? Math.abs(normalized.daysUntilClose)
        : null;
    const prob = Math.min(100, Math.max(0, Number(deal.probability) || 0));

    const openDeal = () => {
      onSelect?.(deal.id);
      onClick?.(deal);
    };

    return (
      <div ref={ref} {...draggableProps}>
        <article
          {...dragHandleProps}
          onClick={openDeal}
          className={cn(
            "group rounded-[22px] bg-white dark:bg-[#1D1E22] border p-4 transition-all cursor-grab active:cursor-grabbing select-none",
            isDragging
              ? "shadow-2xl ring-2 ring-[#FACC15] border-[#FACC15] scale-[1.02] z-50"
              : isSelected
                ? "border-[#222326] dark:border-[#FACC15] shadow-md"
                : isPinned
                  ? "border-[#FACC15] bg-[#FEF9C3]/20 dark:bg-[#FACC15]/[0.06] shadow-xs"
                  : "border-black/[0.07] dark:border-white/[0.08] hover:border-[#222326]/35 dark:hover:border-[#FACC15]/45 hover:shadow-md",
          )}
        >
          {/* Top Row: Company + Urgency / Pin */}
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black text-white shrink-0"
                style={{ backgroundColor: stageColor || "#222326" }}
              >
                {(deal.company || deal.title || "D").charAt(0).toUpperCase()}
              </span>
              <span className="text-xs font-bold text-[#5C5E64] dark:text-slate-300 truncate">
                {deal.company || "ไม่ระบุบริษัท"}
              </span>
            </div>

            <div
              className="flex items-center gap-1 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-pressed={isPinned}
                aria-label={"ปักหมุด " + deal.title}
                onClick={() => onPin?.(deal.id)}
                className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center transition-colors cursor-pointer",
                  isPinned
                    ? "bg-[#FACC15] text-[#18181A]"
                    : "text-slate-300 hover:text-[#18181A] dark:hover:text-[#FACC15] hover:bg-black/5 dark:hover:bg-white/10",
                )}
              >
                <Star size={12} fill={isPinned ? "currentColor" : "none"} />
              </button>
              <GripVertical
                size={13}
                className="text-slate-300 dark:text-slate-600"
              />
            </div>
          </div>

          {/* Deal Title */}
          <h4 className="text-sm font-extrabold text-[#18181A] dark:text-white leading-snug line-clamp-2 group-hover:text-[#92400E] dark:group-hover:text-[#FACC15] transition-colors">
            {deal.title || "ไม่ระบุชื่อดีล"}
          </h4>

          {!isClosed && (
            <p
              className={cn(
                "mt-1.5 flex items-start gap-1 text-[11px] leading-snug",
                deal.next_step
                  ? "text-[#5C5E64] dark:text-slate-300 font-semibold"
                  : "text-slate-400 dark:text-slate-500 italic",
              )}
            >
              <ChevronRight size={11} className="mt-[2px] shrink-0" />
              <span className="line-clamp-2">
                {deal.next_step || "ยังไม่มีขั้นตอนถัดไป"}
              </span>
            </p>
          )}

          {/* Value & Probability Row */}
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <strong className="number-display text-lg font-black text-[#18181A] dark:text-white tabular-nums">
              {formatCurrency(deal.value)}
            </strong>
            <span
              className={cn(
                "text-[11px] font-black px-2 py-0.5 rounded-full tabular-nums",
                prob >= 70
                  ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : prob >= 40
                    ? "bg-[#FEF9C3] dark:bg-[#FACC15]/20 text-[#18181A] dark:text-[#FACC15]"
                    : "bg-slate-100 dark:bg-white/10 text-slate-500",
              )}
            >
              โอกาส {prob}%
            </span>
          </div>

          {/* Sleek Probability Bar */}
          <div className="h-1.5 w-full bg-black/[0.06] dark:bg-white/10 rounded-full overflow-hidden mt-2">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${prob}%`,
                backgroundColor:
                  prob >= 70 ? "#10b981" : prob >= 40 ? "#EAB308" : "#94a3b8",
              }}
            />
          </div>

          {/* Smart Footer: Timeline Status + Quick Stage / AI Actions */}
          <div
            className="mt-3 pt-2.5 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px] font-bold truncate",
                isOverdue
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-[#5C5E64] dark:text-slate-400",
              )}
            >
              <Clock size={11} className="shrink-0" />
              {isOverdue
                ? overdueDays
                  ? `เลยกำหนด ${overdueDays} วัน`
                  : "เลยกำหนดปิด"
                : normalized.daysUntilClose !== null &&
                    normalized.daysUntilClose !== undefined
                  ? `ปิดใน ${Math.max(0, normalized.daysUntilClose)} วัน`
                  : deal.contact || "ยังไม่ระบุวันปิด"}
            </span>

            <div className="flex items-center gap-1 shrink-0">
              {isOverdue && onSnooze && (
                <button
                  type="button"
                  aria-label={"เลื่อนวันปิด " + deal.title + " ออกไป 7 วัน"}
                  onClick={() => onSnooze(deal.id, 7)}
                  title="เลื่อนวันปิดออกไป 7 วัน"
                  className="h-6 px-2 rounded-full bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-[10px] font-black inline-flex items-center gap-0.5 transition-colors cursor-pointer"
                >
                  +7 วัน
                </button>
              )}
              {canMoveLeft && (
                <button
                  type="button"
                  aria-label={"ย้ายดีล " + deal.title + " ย้อนขั้นตอน"}
                  onClick={() => onMove?.(deal.id, "left")}
                  title="ย้อนขั้นตอน"
                  className="w-6 h-6 rounded-full bg-black/[0.04] dark:bg-white/10 hover:bg-black/10 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ArrowLeft size={11} />
                </button>
              )}

              {onOpenAi && !["won", "lost"].includes(deal.stage) && (
                <button
                  type="button"
                  onClick={() => onOpenAi(deal)}
                  title="ร่างข้อความติดตามด้วย AI"
                  className="w-6 h-6 rounded-full bg-[#FEF9C3] hover:bg-[#FACC15] text-[#18181A] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Sparkles size={11} />
                </button>
              )}

              {canMoveRight && (
                <button
                  type="button"
                  aria-label={"ย้ายดีล " + deal.title + " ขั้นตอนถัดไป"}
                  onClick={() => onMove?.(deal.id, "right")}
                  className="h-6 px-2.5 rounded-full bg-[#222326] hover:bg-[#18181A] dark:bg-[#FACC15] dark:hover:bg-[#EAB308] text-white dark:text-[#18181A] text-[10px] font-black inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>{nextStageLabel ? `ไป${nextStageLabel}` : "ถัดไป"}</span>
                  <ChevronRight size={11} />
                </button>
              )}
            </div>
          </div>
        </article>
      </div>
    );
  }),
);
