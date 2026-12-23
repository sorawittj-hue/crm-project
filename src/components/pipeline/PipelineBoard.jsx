import { buildCloseUpdates } from "../../hooks/useDealWorkflow";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DragDropContext, Droppable } from "@hello-pangea/dnd";
import { CheckSquare, Maximize2, Minimize2, Plus, X } from "lucide-react";
import { cn, parseYearMonth } from "../../lib/utils";
import { formatFullCurrency as formatCurrency } from "../../lib/formatters";
import {
  useHorizontalScroll,
  usePipelineKeyboard,
} from "../../hooks/useHorizontalScroll";
import { STAGE_COLORS, STAGE_IDS, STAGE_LABELS } from "../../lib/constants";
import { toISODate } from "../../utils/workQueue";
import DealFocus from "./board/DealFocus";
import DealTable from "./board/DealTable";
import StageCards from "./board/StageCards";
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
import ConfirmDialog from "../ui/ConfirmDialog";
import BulkDealActionsDialog from "./BulkDealActionsDialog";

const STAGE_CONFIG = Object.fromEntries(
  STAGE_IDS.map((id) => [id, { label: STAGE_LABELS[id], dotColor: STAGE_COLORS[id] }]),
);

const STAGES = STAGE_IDS;

const isOpenOverdue = (deal) =>
  !["won", "lost"].includes(deal.stage) &&
  (deal.urgency === "overdue" || deal.carriedOver);

const KANBAN_PAGE_SIZE = 25;

const QUICK_FILTERS = [
  { id: "all", label: "ทั้งหมด" },
  { id: "overdue", label: "เลยกำหนดปิด" },
  { id: "at-risk", label: "เงียบเกิน 7 วัน" },
  { id: "high-value", label: "ตั้งแต่ 1 ล้าน" },
  { id: "my-deals", label: "ของฉัน" },
];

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
  onBulkDealAction,
  bulkProgress,
  renderDeal,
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
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkAction, setBulkAction] = useState(null); // 'lost' | 'reschedule' | 'next_step'
  const [aiModalDeal, setAiModalDeal] = useState(null);
  const [localDeals, setLocalDeals] = useState(deals);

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
  const [internalViewMode] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 768
      ? "list"
      : "kanban",
  );
  const viewMode = controlledViewMode || internalViewMode;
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
        avgInactive,
        atRisk,
        isCritical,
        isWarning,
      };
      return acc;
    }, {});
  }, [monthDeals]);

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
      const nextDate = toISODate(next);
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
    const deal = deals.find((d) => d.id === reasonModal.dealId);
    const updates = buildCloseUpdates(deal || {}, reasonModal.targetStage, {
      reason,
      closeDate,
      lostReason,
    });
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

  if (deals.length === 0) {
    return (
      <div className="card px-6 py-16 text-center">
        <h2 className="text-lg font-semibold text-ink">ยังไม่มีดีล</h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-ink-3">
          ใส่ชื่อบริษัท ชื่อดีล วันที่ และราคา แล้วลากการ์ดไปตามขั้นตอนได้เลย
        </p>
        <Button className="mt-5" onClick={() => onAddDeal?.()}>
          <Plus size={16} /> สร้างดีลแรก
        </Button>
      </div>
    );
  }

  const visibleKanbanStages = focusedStage ? [focusedStage] : STAGES;

  return (
    <div className="h-full flex flex-col space-y-3.5">
      <div
        className={cn(
          "flex gap-1.5 overflow-x-auto no-scrollbar",
          viewMode === "kanban" && !focusedStage && "md:hidden",
        )}
        role="group"
        aria-label="กรองตามขั้นตอน"
      >
        {STAGES.map((stageId) => {
          const isFocused = focusedStage === stageId;
          return (
            <button
              key={stageId}
              type="button"
              aria-pressed={isFocused}
              onClick={() => setFocusedStage(isFocused ? null : stageId)}
              className={cn(
                "flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] ring-1 ring-inset transition-colors",
                isFocused
                  ? "bg-brand-soft font-medium text-brand ring-brand"
                  : "bg-surface text-ink-2 ring-line hover:text-ink hover:ring-line-strong",
              )}
            >
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: STAGE_CONFIG[stageId].dotColor }}
              />
              {STAGE_CONFIG[stageId].label}
              <span className="tabular-nums text-ink-3">
                {stageStats[stageId]?.count || 0}
              </span>
              {isFocused && <X size={14} />}
            </button>
          );
        })}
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
                  "flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] transition-colors",
                  isActive
                    ? "bg-brand-soft font-medium text-brand"
                    : "text-ink-2 hover:bg-sunken hover:text-ink",
                )}
              >
                {filter.label}
                <span
                  className={cn(
                    "tabular-nums",
                    filter.id === "overdue" && count > 0
                      ? "font-medium text-bad"
                      : "text-ink-3",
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
                className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong px-3 text-[13px] text-ink hover:bg-sunken"
              >
                <CheckSquare size={13} />
                เลือกทั้ง {processedDeals.length} ดีล
              </button>
            )}

        </div>

        <div className="flex items-center gap-2">
          {isDraggingAny && dragTargetStage && (
            <span className="hidden md:inline-flex items-center rounded-md bg-brand-soft px-3 py-1 text-xs font-semibold text-ink border border-brand">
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
                "hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[13px] text-ink-2 hover:bg-sunken hover:text-ink transition-colors",
              )}
              title="ย่อคอลัมน์ที่ยังไม่มีดีลอัตโนมัติ เพื่อให้เห็นดีลสำคัญเต็มหน้าจอ"
            >
              {compactEmpty ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
              <span>{compactEmpty ? "กางขั้นที่ว่าง" : "ย่อขั้นที่ว่าง"}</span>
            </button>
          )}
        </div>
      </div>

      {/* FLOATING BATCH ACTION BAR */}
      <AnimatePresence>
        {selectedDealIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            style={{ x: "-50%" }}
            className="fixed bottom-20 left-1/2 z-40 flex w-max max-w-[calc(100vw-2rem)] flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-panel px-4 py-3 text-[13px] text-white shadow-pop lg:bottom-6"
          >
            <span className="font-semibold">
              เลือก {selectedDealIds.length} ดีล
            </span>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[13px] text-white/60">ย้ายไป:</span>
              {/* Losing a deal needs a reason, so it has its own button */}
              {STAGES.filter((sId) => sId !== "lost").map((sId) => (
                <button
                  key={sId}
                  type="button"
                  onClick={() => {
                    localDeals
                      .filter((d) => selectedDealIds.includes(d.id) && d.stage !== sId)
                      .forEach((d) =>
                        Promise.resolve(onUpdateDeal(d.id, { stage: sId })).catch(() =>
                          setMoveError("ย้ายบางดีลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"),
                        ),
                      );
                    setSelectedDealIds([]);
                  }}
                  className="rounded-md bg-white/10 px-2.5 py-1 text-[13px] transition-colors hover:bg-white/25"
                >
                  {STAGE_CONFIG[sId].label}
                </button>
              ))}
            </div>

            {onBulkDealAction && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[13px] text-white/60">จัดการ:</span>
                <button
                  type="button"
                  onClick={() => setBulkAction("next_step")}
                  className="rounded-md bg-white/10 px-2.5 py-1 text-[13px] transition-colors hover:bg-white/25"
                >
                  ตั้งขั้นตอนถัดไป
                </button>
                <button
                  type="button"
                  onClick={() => setBulkAction("reschedule")}
                  className="rounded-md bg-white/10 px-2.5 py-1 text-[13px] transition-colors hover:bg-white/25"
                >
                  เลื่อนวันปิด
                </button>
                <button
                  type="button"
                  onClick={() => setBulkAction("lost")}
                  className="rounded-md bg-white/10 px-2.5 py-1 text-[13px] transition-colors hover:bg-bad-fill"
                >
                  ปิดไม่ได้
                </button>
              </div>
            )}

            {onDeleteDeals && (
              <button
                type="button"
                aria-label="ลบดีลที่เลือก"
                onClick={() => setConfirmBulkDelete(true)}
                className="rounded-md bg-bad-fill px-2.5 py-1 text-[13px] font-medium transition-[filter] hover:brightness-110"
              >
                ลบที่เลือก
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedDealIds([])}
              className="px-1 py-1 text-[13px] text-white/70 hover:text-white"
            >
              ยกเลิก
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirmBulkDelete}
        onOpenChange={setConfirmBulkDelete}
        title={`ลบ ${selectedDealIds.length} ดีลที่เลือก`}
        description="ดีลเหล่านี้จะหายไปจากไปป์ไลน์และรายงาน"
        confirmLabel="ลบดีล"
        onConfirm={async () => {
          await onDeleteDeals(selectedDealIds);
          setSelectedDealIds([]);
        }}
      />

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

      {viewMode === "spotlight" && (
        <DealFocus
          deals={processedDeals}
          pinnedIds={pinnedDealIds}
          activeId={selectedDealId}
          onActivate={setSelectedDealId}
          onOpen={onDealClick}
          renderDeal={renderDeal}
        />
      )}

      {viewMode === "list" && (
        <div className="hidden md:block">
          <DealTable
            deals={processedDeals}
            selectedIds={selectedDealIds}
            onSelect={setSelectedDealIds}
            onOpen={onDealClick}
            onMove={initiateMove}
            onDraft={setAiModalDeal}
          />
        </div>
      )}

      {viewMode === "kanban" && (
        <div className="hidden md:block relative">
          <DragDropContext
            onDragStart={handleDragStart}
            onDragUpdate={handleDragUpdate}
            onDragEnd={handleDragEnd}
          >
            <div
              ref={scrollRef}
              className="flex-1 min-h-[420px] relative overflow-x-auto overflow-y-hidden"
            >
              <div className="flex gap-3.5 h-full pb-4 min-w-full">
                {visibleKanbanStages.map((stageId) => {
                  const stage = STAGE_CONFIG[stageId];
                  const stageDeals = dealsByStage[stageId] || [];
                  const {
                    totalValue,
                    avgInactive,
                    isCritical,
                    isWarning,
                  } = stageStats[stageId] || {
                    totalValue: 0,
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
                              title={`กางขั้น ${stage.label}`}
                              className="w-11 shrink-0 rounded-2xl border border-dashed border-line-strong transition-colors hover:border-brand hover:bg-brand-soft cursor-pointer group flex cursor-pointer select-none flex-col items-center px-2 py-4"
                            >
                              <div className="flex flex-col items-center gap-2">
                                <span
                                  className="h-1 w-7 rounded-full"
                                  style={{ backgroundColor: stage.dotColor }}
                                />
                                <span className="text-xs tabular-nums text-ink-3">
                                  0
                                </span>
                              </div>

                              <div className="my-4 [writing-mode:vertical-rl] rotate-180 text-[13px] text-ink-2 group-hover:text-ink">
                                {stage.label}
                              </div>

                              <Plus size={14} className="text-ink-3 group-hover:text-ink" />
                              <div className="hidden">{provided.placeholder}</div>
                            </div>
                          );
                        }

                        return (
                          <div
                            {...provided.droppableProps}
                            ref={provided.innerRef}
                            className={cn(
                              "flex-1 min-w-[272px] max-w-[400px] flex flex-col h-full rounded-2xl border bg-sunken/60",
                              snapshot.isDraggingOver
                                ? "border-brand bg-brand-soft"
                                : "border-line",
                            )}
                          >
                            <div
                              className="mx-3 mt-3 h-1 rounded-full"
                              style={{ backgroundColor: stage.dotColor }}
                            />
                            <div className="px-3 pb-2 pt-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h3 className="truncate text-sm font-semibold text-ink">
                                    {stage.label}{" "}
                                    <span className="font-normal tabular-nums text-ink-3">
                                      {stageDeals.length}
                                    </span>
                                  </h3>
                                  <p className="text-[13px] tabular-nums text-ink-2">
                                    {formatCurrency(totalValue)}
                                  </p>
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
                                        className="h-7 px-2 rounded-lg text-[11px] font-semibold text-ink-3 hover:bg-sunken cursor-pointer"
                                      >
                                        ย่อเก็บ
                                      </button>
                                    )}
                                  {!["won", "lost"].includes(stageId) &&
                                    avgInactive > 0 && (
                                      <span
                                        className={cn(
                                          "text-xs tabular-nums",
                                          isCritical || isWarning
                                            ? "text-warn"
                                            : "text-ink-3",
                                        )}
                                      >
                                        เงียบเฉลี่ย {avgInactive} วัน
                                      </span>
                                    )}
                                </div>
                              </div>
                            </div>

                            {/* Column Cards List */}
                            <div className="flex-1 min-h-[220px] space-y-2 px-2 pb-2">
                              <StageCards
                                deals={stageDeals.slice(0, getStageLimit(stageId))}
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
                                  className="w-full rounded-lg py-2 text-[13px] text-ink-2 hover:bg-sunken"
                                >
                                  แสดงเพิ่ม (อีก{" "}
                                  {stageDeals.length - getStageLimit(stageId)} ดีล)
                                </button>
                              )}
                              {stageDeals.length === 0 &&
                                !snapshot.isDraggingOver && (
                                  <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-ink-3">
                                    <p className="text-[13px]">
                                      ยังไม่มีดีล
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => onAddDeal?.()}
                                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13px] font-medium text-brand hover:bg-brand-soft"
                                    >
                                      <Plus size={13} /> เพิ่มดีล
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
      <div className={cn("space-y-4 md:hidden", viewMode === "spotlight" && "hidden")}>
        {STAGES.map((stageId) => {
          const stage = STAGE_CONFIG[stageId];
          const stageDeals = dealsByStage[stageId] || [];
          if (stageDeals.length === 0) return null;
          if (focusedStage && focusedStage !== stageId) return null;

          return (
            <div
              key={stageId}
              className="bg-surface rounded-2xl border border-line overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: stage.dotColor }} />
                  <h3 className="text-sm font-semibold text-ink">
                    {stage.label}
                  </h3>
                </div>
                <span className="text-[13px] tabular-nums text-ink-3">
                  {stageDeals.length} ดีล
                </span>
              </div>
              <div className="divide-y divide-line">
                {stageDeals.slice(0, getStageLimit(stageId)).map((deal) => (
                  <button
                    type="button"
                    key={deal.id}
                    onClick={() => onDealClick(deal)}
                    className="block w-full p-4 text-left transition-colors hover:bg-sunken"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">
                          {deal.company || "—"}
                        </p>
                        <p className="text-xs text-ink-3 truncate mt-0.5">
                          {deal.title}
                        </p>
                        {!["won", "lost"].includes(deal.stage) && (
                          <p className="mt-1 truncate text-xs">
                            {isOpenOverdue(deal) && (
                              <span className="mr-1.5 font-medium text-bad">
                                เลยกำหนด
                              </span>
                            )}
                            <span
                              className={
                                deal.next_step
                                  ? "text-ink-2"
                                  : "text-ink-3"
                              }
                            >
                              {deal.next_step || "ยังไม่มีขั้นตอนถัดไป"}
                            </span>
                          </p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold text-ink tabular-nums">
                          {formatCurrency(deal.value)}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums text-ink-3">
                          โอกาส {deal.probability ?? 0}%
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
                {stageDeals.length > getStageLimit(stageId) && (
                  <button
                    type="button"
                    onClick={() =>
                      setStageRenderLimit((prev) => ({
                        ...prev,
                        [stageId]: getStageLimit(stageId) + KANBAN_PAGE_SIZE,
                      }))
                    }
                    className="w-full py-3 text-[13px] font-medium text-brand"
                  >
                    แสดงเพิ่ม (อีก {stageDeals.length - getStageLimit(stageId)} ดีล)
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {moveError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad"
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
