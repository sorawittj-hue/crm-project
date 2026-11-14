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

const STAGE_CONFIG = {
  lead: {
    label: "ลูกค้าใหม่",
    icon: <Search size={14} />,
    dot: "bg-slate-400",
    accent: "text-slate-600",
    ring: "ring-slate-200",
    gradientFrom: "from-slate-50",
    gradientTo: "to-slate-100/50",
    headerBg: "bg-gradient-to-br from-slate-50 to-slate-100/80",
    dotColor: "#94a3b8",
    columnBorder: "border-slate-200/60",
    glassBg: "bg-slate-50/40",
    dragOverClass:
      "bg-slate-50/80 border-slate-300 shadow-slate-200/50 ring-slate-400/30",
  },
  contact: {
    label: "นัดเจอ",
    icon: <Users size={14} />,
    dot: "bg-amber-500",
    accent: "text-amber-700",
    ring: "ring-amber-200",
    gradientFrom: "from-amber-50",
    gradientTo: "to-amber-100/50",
    headerBg: "bg-gradient-to-br from-amber-50 to-orange-50/80",
    dotColor: "#f59e0b",
    columnBorder: "border-amber-200/60",
    glassBg: "bg-amber-50/30",
    dragOverClass:
      "bg-amber-50/60 border-amber-300 shadow-amber-200/50 ring-amber-400/30",
  },
  proposal: {
    label: "เสนอราคา",
    icon: <TrendingUp size={14} />,
    dot: "bg-sky-500",
    accent: "text-sky-700",
    ring: "ring-sky-200",
    gradientFrom: "from-sky-50",
    gradientTo: "to-blue-100/50",
    headerBg: "bg-gradient-to-br from-sky-50 to-blue-50/80",
    dotColor: "#0ea5e9",
    columnBorder: "border-sky-200/60",
    glassBg: "bg-sky-50/30",
    dragOverClass:
      "bg-sky-50/60 border-sky-300 shadow-sky-200/50 ring-sky-400/30",
  },
  negotiation: {
    label: "กำลังปิด",
    icon: <Zap size={14} />,
    dot: "bg-amber-400",
    accent: "text-amber-800 dark:text-amber-300",
    ring: "ring-amber-200",
    gradientFrom: "from-amber-50",
    gradientTo: "to-amber-100/50",
    headerBg: "bg-gradient-to-br from-amber-50 to-amber-50/80",
    dotColor: "#FACC15",
    columnBorder: "border-amber-200/70",
    glassBg: "bg-amber-50/35",
    dragOverClass:
      "bg-amber-50/70 border-amber-300 shadow-amber-200/50 ring-amber-400/30",
  },
  won: {
    label: "ปิดได้ ✓",
    icon: <ThumbsUp size={14} />,
    dot: "bg-emerald-500",
    accent: "text-emerald-700",
    ring: "ring-emerald-200",
    gradientFrom: "from-emerald-50",
    gradientTo: "to-green-100/50",
    headerBg: "bg-gradient-to-br from-emerald-50 to-green-50/80",
    dotColor: "#10b981",
    columnBorder: "border-emerald-200/60",
    glassBg: "bg-emerald-50/30",
    dragOverClass:
      "bg-emerald-50/60 border-emerald-300 shadow-emerald-200/50 ring-emerald-400/30",
  },
  lost: {
    label: "ปิดไม่ได้",
    icon: <ThumbsDown size={14} />,
    dot: "bg-rose-500",
    accent: "text-rose-600",
    ring: "ring-rose-200",
    gradientFrom: "from-rose-50",
    gradientTo: "to-red-100/50",
    headerBg: "bg-gradient-to-br from-rose-50 to-red-50/80",
    dotColor: "#f43f5e",
    columnBorder: "border-rose-200/60",
    glassBg: "bg-rose-50/30",
    dragOverClass:
      "bg-rose-50/60 border-rose-300 shadow-rose-200/50 ring-rose-400/30",
  },
};

const STAGES = STAGE_IDS;

const QUICK_FILTERS = [
  { id: "all", label: "ทั้งหมด", icon: Filter, color: "violet" },
  { id: "my-deals", label: "ของฉัน", icon: Star, color: "amber" },
  { id: "high-value", label: "มูลค่าสูง", icon: TrendingUp, color: "emerald" },
  { id: "at-risk", label: "หยุดนิ่ง", icon: AlertTriangle, color: "rose" },
];

export default function PipelineBoard({
  deals = [],
  onDealClick,
  onUpdateDeal,
  selectedMonth,
  selectedYear,
  initialFilter = "all",
  onFilterChange,
  onDeleteDeals,
  controlledViewMode,
  onViewModeChange,
}) {
  const { user } = useAuth();
  const { shouldBlockBasic, isGuestAccount } = useSubscription();
  const openPaywall = useAppStore((state) => state.openPaywall);
  const [activeFilter, setActiveFilter] = useState(initialFilter);
  const [selectedDealId, setSelectedDealId] = useState(null);
  const [reasonModal, setReasonModal] = useState({
    open: false,
    dealId: null,
    targetStage: null,
  });
  const [pinnedDealIds, setPinnedDealIds] = useState([]);
  const [selectedDealIds, setSelectedDealIds] = useState([]);
  const [aiModalDeal, setAiModalDeal] = useState(null);
  const [localDeals, setLocalDeals] = useState(deals);
  const isDraggingRef = useRef(false);
  const [isDraggingAny, setIsDraggingAny] = useState(false);
  const [dragTargetStage, setDragTargetStage] = useState(null);
  const [moveError, setMoveError] = useState(null);
  const pendingMoveIdsRef = useRef(new Set());
  const pendingMoveSnapshotsRef = useRef(new Map());

  // Sync external deals into local state — but never interrupt an ongoing drag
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
    const handleResize = () => {
      if (window.innerWidth < 768)
        setInternalViewMode((v) => (v === "kanban" ? "list" : v));
    };
    window.addEventListener("resize", handleResize, { passive: true });
    return () => window.removeEventListener("resize", handleResize);
  }, []);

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

  const [bulkMode, setBulkMode] = useState(false);
  const [bulkSelected, setBulkSelected] = useState(new Set());

  // eslint-disable-next-line react-hooks/purity
  const nowMsRef = useRef(Date.now());

  const processedDeals = useMemo(() => {
    // Refresh timestamp each time deals change, captured outside render path
    // eslint-disable-next-line react-hooks/purity
    nowMsRef.current = Date.now();
    const nowMs = nowMsRef.current;

    const targetMonth =
      selectedMonth !== undefined ? selectedMonth : new Date().getMonth();
    const targetYear =
      selectedYear !== undefined ? selectedYear : new Date().getFullYear();

    let result = localDeals.map((deal) => {
      const createdRaw = deal.createdAt || deal.created_at;
      const createdMs = createdRaw ? new Date(createdRaw).getTime() : nowMs;
      const agingDays = Math.floor((nowMs - createdMs) / 86_400_000);
      return {
        ...deal,
        agingDays,
      };
    });

    result = result.filter((deal) => {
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

    switch (activeFilter) {
      case "my-deals":
        result = result.filter(
          (deal) =>
            deal.assigned_to === user?.id || deal.assigned_to === "leader",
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
      default:
        break;
    }
    return result;
  }, [localDeals, activeFilter, selectedMonth, selectedYear, user?.id]);

  const dealsByStage = useMemo(() => {
    return STAGES.reduce((acc, stageId) => {
      acc[stageId] = processedDeals.filter((d) => d.stage === stageId);
      return acc;
    }, {});
  }, [processedDeals]);

  const stageStats = useMemo(() => {
    return STAGES.reduce((acc, stageId) => {
      const stageDeals = dealsByStage[stageId] || [];
      const totalValue = stageDeals.reduce(
        (sum, d) => sum + (Number(d.value) || 0),
        0,
      );

      // Compute column stats for heatmap
      const normalized = stageDeals.map((d) => normalizeDealForIntelligence(d));
      const active = normalized.filter((d) => d.isActive);
      const avgInactive =
        active.length > 0
          ? Math.round(
              active.reduce((sum, d) => sum + (d.daysInactive || 0), 0) /
                active.length,
            )
          : 0;
      const atRisk = active.filter((d) => d.isAtRisk).length;
      const isCritical =
        !["won", "lost"].includes(stageId) &&
        (avgInactive >= 10 || atRisk >= 3);
      const isWarning =
        !["won", "lost"].includes(stageId) &&
        !isCritical &&
        (avgInactive >= 5 || atRisk >= 1);

      acc[stageId] = {
        totalValue,
        activeCount: active.length,
        avgInactive,
        atRisk,
        isCritical,
        isWarning,
      };
      return acc;
    }, {});
  }, [dealsByStage]);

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
    // Disable pointer events on all text during drag to prevent jank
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

      const targetStage = destination.droppableId;
      initiateMove(draggedDeal.id, targetStage);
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
        const targetStage = STAGES[newIndex];
        initiateMove(dealId, targetStage);
      }
    },
    [localDeals, initiateMove],
  );

  const submitReason = (reason, closeDate, lostReason) => {
    const isWon = reasonModal.targetStage === "won";
    const deal = deals.find((d) => d.id === reasonModal.dealId); // use original deals for metadata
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
    // Revert optimistic update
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

  if (deals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center bg-[#FAF9F5]/90 dark:bg-[#1A1B1F]/90 backdrop-blur-sm rounded-[28px] border border-black/[0.06] dark:border-white/[0.08] shadow-sm mx-4 my-8 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#FEF9C3]/40 via-transparent to-amber-50/30 dark:from-[#FACC15]/5 dark:to-transparent" />
        <div className="relative z-10 max-w-md mx-auto flex flex-col items-center">
          <div className="w-24 h-24 bg-[#222326] dark:bg-[#FACC15] rounded-3xl flex items-center justify-center mb-6 shadow-md rotate-3 hover:rotate-6 transition-transform duration-500">
            <Briefcase size={40} className="text-[#FACC15] dark:text-[#18181A] drop-shadow-md" />
          </div>
          <h2 className="text-2xl font-black text-[#18181A] dark:text-white tracking-tight mb-3">
            ยินดีต้อนรับสู่ Nova Pipeline
          </h2>
          <p className="text-[#5C5E64] dark:text-slate-400 text-sm mb-8 leading-relaxed font-medium">
            พื้นที่ทำงานหลักสำหรับบริหารจัดการการขายของคุณ
            เริ่มต้นสร้างดีลแรกของคุณเพื่อติดตามความคืบหน้าและปิดการขายอย่างมืออาชีพ
          </p>
          <Button
            size="lg"
            onClick={() => useAppStore.getState().setIsQuickAddOpen(true)}
            className="bg-[#222326] hover:bg-[#111214] dark:bg-[#FACC15] dark:hover:bg-[#EAB308] text-white dark:text-[#18181A] shadow-lg shadow-black/15 px-8 py-6 rounded-full text-base font-bold transition-all hover:scale-105"
          >
            <Plus className="mr-2" size={20} />
            สร้างดีลแรกของคุณ
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* QUICK FILTER BAR */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {QUICK_FILTERS.map((filter) => {
            const isActive = activeFilter === filter.id;
            const count =
              filter.id === "all"
                ? processedDeals.length
                : filter.id === "my-deals"
                  ? processedDeals.filter(
                      (d) =>
                        d.assigned_to === user?.id ||
                        d.assigned_to === "leader",
                    ).length
                  : filter.id === "high-value"
                    ? processedDeals.filter((d) => Number(d.value) >= 1000000)
                        .length
                    : processedDeals.filter(
                        (d) =>
                          d.agingDays > 7 && !["won", "lost"].includes(d.stage),
                      ).length;

            return (
              <motion.button
                key={filter.id}
                onClick={() => handleFilterChange(filter.id)}
                aria-pressed={isActive}
                aria-label={`${filter.label} ${count} ดีล`}
                whileTap={{ scale: 0.95 }}
                className={cn(
                  "flex items-center gap-2 px-4 h-9 rounded-full text-xs font-bold transition-all duration-300 whitespace-nowrap border",
                  isActive
                    ? "bg-[#222326] dark:bg-[#FACC15] text-white dark:text-[#18181A] border-transparent shadow-md shadow-black/15"
                    : "bg-[#FAF9F5]/90 dark:bg-white/[0.05] backdrop-blur-md text-[#5C5E64] dark:text-slate-300 border-black/[0.08] dark:border-white/10 hover:bg-[#FEF9C3]/60 dark:hover:bg-white/10 hover:text-[#18181A] dark:hover:text-white",
                )}
              >
                <filter.icon size={13} strokeWidth={2.5} />
                <span>{filter.label}</span>
                <span
                  className={cn(
                    "text-[10px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center",
                    isActive
                      ? "bg-white/20 dark:bg-black/15 text-white dark:text-[#18181A]"
                      : "bg-black/[0.06] dark:bg-white/10 text-[#5C5E64] dark:text-slate-400",
                  )}
                >
                  {count}
                </span>
              </motion.button>
            );
          })}

          <button
            onClick={() => {
              setBulkMode((b) => !b);
              setBulkSelected(new Set());
            }}
            className={cn(
              "flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-bold border transition-all",
              bulkMode
                ? "bg-[#222326] dark:bg-[#FACC15] text-white dark:text-[#18181A] border-transparent"
                : "bg-[#FAF9F5]/90 dark:bg-white/[0.05] text-[#5C5E64] dark:text-slate-300 border-black/[0.08] dark:border-white/10 hover:border-black/20 dark:hover:border-[#FACC15]/40 hover:text-[#18181A] dark:hover:text-white",
            )}
          >
            <CheckSquare size={13} />
            {bulkMode && bulkSelected.size > 0
              ? `${bulkSelected.size} รายการ`
              : "เลือกหลาย"}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {isDraggingAny && dragTargetStage && (
            <span className="hidden md:inline-flex items-center rounded-full bg-[#FEF9C3] dark:bg-[#FACC15]/15 px-3 py-1 text-[11px] font-bold text-[#18181A] dark:text-[#FACC15] ring-1 ring-amber-300 dark:ring-[#FACC15]/30">
              ปล่อยเพื่อย้ายไป{" "}
              {STAGE_CONFIG[dragTargetStage]?.label || dragTargetStage}
            </span>
          )}
          {viewMode === "kanban" && (
            <p className="text-xs text-slate-400 flex items-center gap-1.5 hidden md:flex">
              <GripVertical size={12} />
              ลากเพื่อย้ายขั้นตอน
            </p>
          )}
          {!controlledViewMode && (
            <div className="flex items-center bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 rounded-xl p-1 gap-1 shadow-sm">
              <button
                onClick={() => handleViewModeChange("kanban")}
                aria-label="แสดงแบบคัมบัง"
                aria-pressed={viewMode === "kanban"}
                className={cn(
                  "p-1.5 rounded-lg transition-all",
                  viewMode === "kanban"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-700",
                )}
                title="Kanban"
              >
                <LayoutGrid size={14} />
              </button>
              <button
                onClick={() => handleViewModeChange("list")}
                aria-label="แสดงแบบรายการ"
                aria-pressed={viewMode === "list"}
                className={cn(
                  "p-1.5 rounded-lg transition-all",
                  viewMode === "list"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-700",
                )}
                title="รายการ"
              >
                <List size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* FLOATING BATCH ACTION BAR */}
      <AnimatePresence>
        {bulkMode && bulkSelected.size > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-700"
          >
            <span className="text-xs font-black text-white">
              {bulkSelected.size} ดีล
            </span>
            <div className="w-px h-5 bg-slate-600 mx-1" />
            <button
              onClick={() => {
                setBulkSelected(new Set());
                setBulkMode(false);
              }}
              className="text-xs text-slate-400 hover:text-white px-2 transition-colors"
            >
              ✕ ยกเลิก
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedDealIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] bg-slate-900/95 text-white backdrop-blur-xl border border-slate-700/80 px-6 py-3.5 rounded-2xl shadow-2xl flex items-center gap-4 text-xs font-bold"
          >
            <span>เลือกแล้ว {selectedDealIds.length} ดีล</span>
            <div className="h-4 w-px bg-slate-700" />

            <div className="flex items-center gap-2">
              <span className="text-slate-400 text-[10px] uppercase font-black">
                ย้ายด่าน:
              </span>
              {STAGES.map((sId) => (
                <button
                  key={sId}
                  onClick={() => {
                    selectedDealIds.forEach((id) =>
                      onUpdateDeal(id, { stage: sId }),
                    );
                    setSelectedDealIds([]);
                  }}
                  className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-[#FACC15] hover:text-[#18181A] transition-colors text-[10px] font-black"
                >
                  {STAGE_CONFIG[sId].label}
                </button>
              ))}
            </div>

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
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 transition-colors text-[10px] font-black"
              >
                ลบที่เลือก
              </button>
            )}

            <button
              onClick={() => setSelectedDealIds([])}
              className="ml-2 text-slate-400 hover:text-white text-[10px] font-bold underline"
            >
              ยกเลิก
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LIST VIEW (Desktop Only) */}
      {viewMode === "list" && (
        <div className="hidden md:block overflow-y-auto rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] bg-[#FAF9F5]/90 dark:bg-[#1A1B1F]/90 shadow-sm">
          {processedDeals.length === 0 ? (
            <div className="py-20 text-center">
              <div className="w-16 h-16 bg-slate-100 dark:bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Filter
                  size={24}
                  className="text-slate-300 dark:text-slate-600"
                />
              </div>
              <p className="text-slate-400 text-sm font-medium">
                ไม่พบดีลที่ตรงกับเงื่อนไข
              </p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-white/[0.04] backdrop-blur-sm border-b border-slate-200/80 dark:border-white/10">
                  <th className="text-left px-5 py-3.5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    บริษัท / ดีล
                  </th>
                  <th className="text-left px-5 py-3.5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    ขั้นตอน
                  </th>
                  <th className="text-right px-5 py-3.5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    มูลค่า
                  </th>
                  <th className="text-center px-5 py-3.5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    โอกาส
                  </th>
                  <th className="text-center px-5 py-3.5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    ไม่มีกิจกรรม
                  </th>
                  <th className="text-center px-5 py-3.5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    จัดการ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {processedDeals.map((deal, idx) => {
                  const stage = STAGE_CONFIG[deal.stage];
                  const isStagnant =
                    deal.agingDays > 7 && !["won", "lost"].includes(deal.stage);
                  return (
                    <motion.tr
                      key={deal.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.03 }}
                      onClick={() => onDealClick(deal)}
                      className={cn(
                        "hover:bg-gradient-to-r hover:from-amber-50/60 hover:to-white dark:hover:from-amber-400/10 dark:hover:to-transparent cursor-pointer transition-all duration-300 group hover:shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] relative z-10 hover:z-20",
                        isStagnant && "bg-rose-50/30 dark:bg-rose-950/20",
                      )}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${stage.dotColor}cc, ${stage.dotColor})`,
                            }}
                          >
                            {(deal.company || "D").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-[#18181A] dark:text-white group-hover:text-amber-700 dark:group-hover:text-[#FACC15] transition-colors truncate max-w-[180px]">
                              {deal.company || "—"}
                            </p>
                            <p className="text-xs text-slate-400 truncate max-w-[180px]">
                              {deal.title}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold",
                            stage.accent,
                          )}
                          style={{
                            backgroundColor: `${stage.dotColor}15`,
                            border: `1px solid ${stage.dotColor}30`,
                          }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: stage.dotColor }}
                          />
                          {stage.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-black text-slate-900 dark:text-white tabular-nums text-sm">
                        {formatCurrency(deal.value)}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={cn(
                              "text-xs font-bold tabular-nums",
                              deal.probability >= 70
                                ? "text-emerald-600"
                                : deal.probability >= 40
                                  ? "text-slate-700"
                                  : "text-slate-400",
                            )}
                          >
                            {deal.probability ?? "—"}%
                          </span>
                          <div className="w-12 h-1 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${deal.probability || 0}%`,
                                backgroundColor:
                                  deal.probability >= 70
                                    ? "#10b981"
                                    : deal.probability >= 40
                                      ? "#FACC15"
                                      : "#cbd5e1",
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-lg tabular-nums",
                            isStagnant
                              ? "bg-rose-100 text-rose-600"
                              : "bg-slate-100 text-slate-500",
                          )}
                        >
                          {isStagnant && <Clock size={10} />}
                          {deal.agingDays}ว
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div
                          className="flex items-center justify-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            disabled={STAGES.indexOf(deal.stage) === 0}
                            onClick={() => handleMoveDeal(deal.id, "left")}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-all"
                          >
                            <ArrowLeft size={13} />
                          </button>
                          <button
                            onClick={() => onDealClick(deal)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#5C5E64] dark:text-slate-400 hover:bg-[#FEF9C3] dark:hover:bg-[#FACC15]/15 hover:text-[#18181A] dark:hover:text-[#FACC15] transition-all"
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            disabled={
                              STAGES.indexOf(deal.stage) === STAGES.length - 1
                            }
                            onClick={() => handleMoveDeal(deal.id, "right")}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:bg-black/5 dark:hover:bg-white/10 hover:text-[#18181A] dark:hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-all"
                          >
                            <ChevronRight size={13} />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* KANBAN BOARD (Desktop Only) */}
      {viewMode === "kanban" && (
        <div className="nova-kanban-board hidden md:block relative">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(215, 47, 89,0.05),transparent_40%),radial-gradient(circle_at_bottom_left,rgba(56,189,248,0.05),transparent_40%)] rounded-[2rem] pointer-events-none" />
          <DragDropContext
            onDragStart={handleDragStart}
            onDragUpdate={handleDragUpdate}
            onDragEnd={handleDragEnd}
          >
            <div
              ref={scrollRef}
              className="flex-1 min-h-[560px] relative overflow-x-auto overflow-y-hidden custom-scrollbar-horizontal"
            >
              <div
                className="flex gap-4 h-full pb-4"
                style={{ minWidth: "max-content" }}
              >
                {STAGES.map((stageId) => {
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

                  return (
                    <Droppable
                      droppableId={stageId}
                      direction="vertical"
                      key={stageId}
                    >
                      {(provided, snapshot) => (
                        <div
                          {...provided.droppableProps}
                          ref={provided.innerRef}
                          className={cn(
                            "nova-kanban-column flex-shrink-0 flex flex-col w-[280px] h-full rounded-xl border overflow-hidden",
                            snapshot.isDraggingOver
                              ? `ring-2 ${stage.dragOverClass} transition-none bg-amber-50/40 dark:bg-amber-950/20`
                              : isCritical
                                ? "border-rose-200/80 dark:border-rose-800/40 bg-rose-50/20 dark:bg-rose-950/20"
                                : isWarning
                                  ? "border-amber-200/80 dark:border-amber-800/40 bg-amber-50/15 dark:bg-amber-950/20"
                                  : `${stage.columnBorder} dark:border-white/10`,
                            !isDraggingAny && "transition-all duration-300",
                          )}
                        >
                          {/* Top gradient accent line */}
                          <div
                            className="h-1.5 w-full relative z-10"
                            style={{
                              background: `linear-gradient(90deg, ${stage.dotColor}, ${stage.dotColor}88)`,
                              boxShadow: `0 0 12px 1px ${stage.dotColor}66`,
                            }}
                          />

                          {/* Column header */}
                          <div
                            className={cn(
                              "nova-column-heading px-4 pt-3.5 pb-3 border-b border-slate-100/80 dark:border-white/5",
                              stage.headerBg,
                              "dark:bg-white/[0.02]",
                            )}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-md shrink-0"
                                  style={{
                                    background: `linear-gradient(135deg, ${stage.dotColor}, ${stage.dotColor}dd)`,
                                    boxShadow: `0 4px 12px ${stage.dotColor}35`,
                                  }}
                                >
                                  <span className="text-[11px]">
                                    {stage.icon}
                                  </span>
                                </div>
                                <div>
                                  <h3 className="text-sm font-black text-slate-900 dark:text-white leading-tight tracking-tight">
                                    {stage.label}
                                  </h3>
                                  <div className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full bg-white/60 dark:bg-white/10 border border-slate-100/50 dark:border-white/10 shadow-sm backdrop-blur-sm">
                                    <span
                                      className="text-[11px] font-extrabold tabular-nums leading-none bg-clip-text text-transparent"
                                      style={{
                                        backgroundImage: `linear-gradient(135deg, ${stage.dotColor}, ${stage.dotColor}99)`,
                                      }}
                                    >
                                      {formatCurrency(totalValue)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <span
                                className="text-xs font-black px-2.5 py-1 rounded-xl text-white shadow-sm min-w-[28px] text-center"
                                style={{
                                  background: `linear-gradient(135deg, ${stage.dotColor}, ${stage.dotColor}cc)`,
                                }}
                              >
                                {stageDeals.length}
                              </span>
                            </div>

                            {/* Stagnation indicator */}
                            {!["won", "lost"].includes(stageId) &&
                              activeCount > 0 && (
                                <div
                                  className={cn(
                                    "flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9px] font-extrabold w-fit mt-1",
                                    isCritical
                                      ? "bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800/40"
                                      : isWarning
                                        ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/40"
                                        : "bg-slate-100/80 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200/60 dark:border-white/5",
                                  )}
                                >
                                  {isCritical ? (
                                    <AlertTriangle
                                      size={8}
                                      className="animate-pulse"
                                    />
                                  ) : isWarning ? (
                                    <Clock size={8} />
                                  ) : null}
                                  นิ่งเฉลี่ย {avgInactive} วัน
                                </div>
                              )}
                          </div>

                          {/* Cards */}
                          <div className="flex-1 min-h-[180px] overflow-y-auto px-3 py-3 custom-scrollbar-thin">
                            <InnerList
                              deals={stageDeals}
                              stageColor={stage.dotColor}
                              selectedDealId={selectedDealId}
                              pinnedDealIds={pinnedDealIds}
                              STAGES={STAGES}
                              setSelectedDealId={setSelectedDealId}
                              onDealClick={onDealClick}
                              togglePin={togglePin}
                              handleMoveDeal={handleMoveDeal}
                              isDraggingAny={isDraggingAny}
                            />
                            {provided.placeholder}
                            {stageDeals.length === 0 &&
                              !snapshot.isDraggingOver && (
                                <div className="h-32 border-2 border-dashed border-slate-200/60 rounded-xl flex flex-col items-center justify-center text-slate-300 gap-2 bg-slate-50/30">
                                  <div className="w-8 h-8 rounded-xl border-2 border-dashed border-slate-200 flex items-center justify-center">
                                    <Plus
                                      size={14}
                                      className="text-slate-300"
                                    />
                                  </div>
                                  <p className="text-xs font-medium">
                                    ลากดีลมาที่นี่
                                  </p>
                                </div>
                              )}
                          </div>
                        </div>
                      )}
                    </Droppable>
                  );
                })}
              </div>
            </div>
          </DragDropContext>
        </div>
      )}

      {/* MOBILE LIST VIEW (Always visible on mobile, ignores viewMode) */}
      <div className="block md:hidden space-y-4">
        {STAGES.map((stageId) => {
          const stage = STAGE_CONFIG[stageId];
          const stageDeals = dealsByStage[stageId] || [];
          if (stageDeals.length === 0) return null;

          return (
            <div
              key={stageId}
              className="bg-[#FAF9F5]/90 dark:bg-[#1A1B1F]/90 rounded-[24px] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden shadow-sm"
            >
              <div
                className={cn(
                  "px-4 py-3 border-b border-slate-100 dark:border-white/5 flex items-center justify-between",
                  stage.headerBg,
                  "dark:bg-white/[0.02]",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-7 h-7 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
                    style={{ backgroundColor: stage.dotColor }}
                  >
                    <span className="text-[10px]">{stage.icon}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                    {stage.label}
                  </h3>
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white/50 dark:bg-white/10 text-slate-700 dark:text-slate-200 shadow-sm border border-white/20 dark:border-white/10">
                  {stageDeals.length} ดีล
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {stageDeals.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => onDealClick(deal)}
                    className="p-4 hover:bg-slate-50 dark:hover:bg-white/[0.04] active:bg-slate-100 dark:active:bg-white/[0.08] transition-colors cursor-pointer relative overflow-hidden"
                  >
                    <div
                      className="absolute left-0 top-0 bottom-0 w-1"
                      style={{ backgroundColor: stage.dotColor }}
                    />
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {deal.company || "—"}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {deal.title}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(deal.value)}
                        </p>
                        {deal.probability !== undefined &&
                          deal.probability !== null && (
                            <p
                              className={cn(
                                "text-xs font-bold mt-1 tabular-nums",
                                deal.probability >= 70
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : deal.probability >= 40
                                    ? "text-amber-600 dark:text-[#FACC15]"
                                    : "text-slate-400 dark:text-slate-500",
                              )}
                            >
                              {deal.probability}% โอกาส
                            </p>
                          )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {processedDeals.length === 0 && (
          <div className="py-12 text-center bg-white rounded-2xl border border-slate-200">
            <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <Filter size={20} className="text-slate-300" />
            </div>
            <p className="text-slate-400 text-sm font-medium">
              ไม่พบดีลที่ตรงกับเงื่อนไข
            </p>
          </div>
        )}
      </div>

      {moveError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
        >
          <span>{moveError}</span>
          <button
            type="button"
            onClick={() => setMoveError(null)}
            className="text-xs underline underline-offset-2"
          >
            ปิด
          </button>
        </div>
      )}

      {/* AI FOLLOW-UP MODAL */}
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
    isDraggingAny,
  }) => {
    return (
      <>
        {deals.map((deal, index) => (
          <Draggable key={deal.id} draggableId={String(deal.id)} index={index}>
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
                canMoveLeft={STAGES.indexOf(deal.stage) > 0}
                canMoveRight={STAGES.indexOf(deal.stage) < STAGES.length - 1}
                onSelect={setSelectedDealId}
                onClick={onDealClick}
                onPin={togglePin}
                onMove={handleMoveDeal}
                stageColor={stageColor}
              />
            )}
          </Draggable>
        ))}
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
      onSelect,
      onClick,
      onPin,
      onMove,
      draggableProps,
      dragHandleProps,
    },
    ref,
  ) {
    const normalized = useMemo(
      () => normalizeDealForIntelligence(deal),
      [deal],
    );
    const urgency = getCloseDateUrgency(normalized);
    const isOverdue = urgency === "overdue";
    const openDeal = () => {
      onSelect?.(deal.id);
      onClick?.(deal);
    };
    return (
      <div ref={ref} {...draggableProps} className="nova-kanban-item">
        <article
          {...dragHandleProps}
          className={cn(
            "nova-deal-card",
            isSelected && "is-selected",
            isDragging && "is-dragging",
          )}
        >
          <div className="nova-deal-card-top">
            <span className="nova-company-avatar">
              {(deal.company || deal.title || "D").charAt(0).toUpperCase()}
            </span>
            <span>{deal.company || "ยังไม่ได้ระบุบริษัท"}</span>
            <GripVertical size={14} />
          </div>
          <button className="nova-card-title" onClick={openDeal}>
            {deal.title || "ไม่ระบุชื่อดีล"}
          </button>
          <div className="nova-card-value">
            <strong>{formatCurrency(deal.value)}</strong>
            <span>{deal.probability || 0}%</span>
          </div>
          <div className="nova-card-probability">
            <i
              style={{
                width:
                  Math.min(100, Math.max(0, Number(deal.probability) || 0)) +
                  "%",
              }}
            />
          </div>
          <div className="nova-card-meta">
            <span className={cn(isOverdue && "nova-overdue")}>
              <Clock size={12} />
              {isOverdue
                ? "เลยกำหนดปิด"
                : normalized.daysUntilClose !== null
                  ? "ปิดใน " + Math.max(0, normalized.daysUntilClose) + " วัน"
                  : "ยังไม่กำหนดวันปิด"}
            </span>
            {deal.contact && <span title={deal.contact}>{deal.contact}</span>}
          </div>
          <div className="nova-card-actions">
            <button
              disabled={!canMoveLeft}
              aria-label={"ย้ายดีล " + deal.title + " ย้อนขั้นตอน"}
              onClick={() => onMove?.(deal.id, "left")}
            >
              <ArrowLeft size={13} />
              ย้อน
            </button>
            <button
              aria-pressed={isPinned}
              aria-label={"ปักหมุด " + deal.title}
              onClick={() => onPin?.(deal.id)}
            >
              <Star size={13} fill={isPinned ? "currentColor" : "none"} />
              ปักหมุด
            </button>
            <button
              disabled={!canMoveRight}
              aria-label={"ย้ายดีล " + deal.title + " ขั้นตอนถัดไป"}
              onClick={() => onMove?.(deal.id, "right")}
            >
              ถัดไป
              <ChevronRight size={13} />
            </button>
          </div>
        </article>
      </div>
    );
  }),
);
