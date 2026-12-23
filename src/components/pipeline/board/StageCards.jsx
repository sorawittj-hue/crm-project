import { forwardRef, memo, useMemo } from "react";
import { Draggable } from "@hello-pangea/dnd";
import { ArrowLeft, ChevronRight, Sparkles, Star } from "lucide-react";
import { STAGE_LABELS } from "../../../lib/constants";
import { formatFullCurrency as formatCurrency } from "../../../lib/formatters";
import { cn } from "../../../lib/utils";
import { getCloseDateUrgency, normalizeDealForIntelligence } from "../../../utils/salesIntelligence";

const InnerList = memo(
  ({
    deals,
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
                    nextStageId ? STAGE_LABELS[nextStageId] : null
                  }
                  onSelect={setSelectedDealId}
                  onClick={onDealClick}
                  onPin={togglePin}
                  onMove={handleMoveDeal}
                  onSnooze={onSnooze}
                  onOpenAi={onOpenAi}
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

export default InnerList;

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

    const timing = isOverdue
      ? overdueDays
        ? `เลยกำหนด ${overdueDays} วัน`
        : "เลยกำหนดปิด"
      : normalized.daysUntilClose != null
        ? `ปิดใน ${Math.max(0, normalized.daysUntilClose)} วัน`
        : "ไม่มีวันปิด";

    return (
      <div ref={ref} {...draggableProps}>
        <article
          {...dragHandleProps}
          onClick={openDeal}
          className={cn(
            "group select-none rounded-xl border bg-surface p-3 cursor-grab active:cursor-grabbing",
            isDragging
              ? "border-brand shadow-drag"
              : isSelected || isPinned
                ? "border-brand"
                : "border-line hover:border-line-strong",
          )}
        >
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h4 className="line-clamp-2 text-sm font-medium leading-snug text-ink">
                {deal.company || deal.title || "ไม่ระบุชื่อ"}
              </h4>
              {deal.company && deal.title && deal.title !== deal.company && (
                <p className="truncate text-[13px] text-ink-3">{deal.title}</p>
              )}
            </div>
            <button
              type="button"
              aria-pressed={isPinned}
              aria-label={(isPinned ? "เลิกปักหมุด " : "ปักหมุด ") + deal.title}
              onClick={(e) => {
                e.stopPropagation();
                onPin?.(deal.id);
              }}
              className={cn(
                "-mr-1 -mt-1 rounded-md p-1.5 transition-colors hover:bg-sunken",
                isPinned
                  ? "text-brand"
                  : "text-ink-3 md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100",
              )}
            >
              <Star size={14} fill={isPinned ? "currentColor" : "none"} />
            </button>
          </div>

          <p className="mt-2 flex items-baseline justify-between gap-2">
            <strong className="text-[15px] font-semibold tabular-nums text-ink">
              {formatCurrency(deal.value)}
            </strong>
            <span className="text-xs tabular-nums text-ink-3" title="โอกาสปิด">
              {prob}%
            </span>
          </p>

          {!isClosed && (
            <p className="mt-1 text-xs leading-snug">
              <span className={isOverdue ? "font-medium text-bad" : "text-ink-3"}>
                {timing}
              </span>
              {deal.next_step && (
                <span className="text-ink-2"> · {deal.next_step}</span>
              )}
            </p>
          )}

          <div
            className="-mx-1 mt-2 flex items-center gap-0.5"
            onClick={(e) => e.stopPropagation()}
          >
            {isOverdue && onSnooze && (
              <button
                type="button"
                aria-label={"เลื่อนวันปิด " + deal.title + " เป็นอีก 7 วันจากวันนี้"}
                title="เลื่อนวันปิดเป็นอีก 7 วันจากวันนี้"
                onClick={() => onSnooze(deal.id, 7)}
                className="h-7 rounded-md px-2 text-xs text-ink-2 hover:bg-sunken hover:text-ink"
              >
                เลื่อน 7 วัน
              </button>
            )}
            {onOpenAi && !isClosed && (
              <button
                type="button"
                aria-label={"ร่างข้อความติดตาม " + deal.title}
                title="ร่างข้อความติดตามด้วย AI"
                onClick={() => onOpenAi(deal)}
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-3 hover:bg-sunken hover:text-ink"
              >
                <Sparkles size={14} />
              </button>
            )}
            <span className="flex-1" />
            {canMoveLeft && (
              <button
                type="button"
                aria-label={"ย้ายดีล " + deal.title + " ย้อนขั้นตอน"}
                title="ย้อนขั้นตอน"
                onClick={() => onMove?.(deal.id, "left")}
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-3 hover:bg-sunken hover:text-ink"
              >
                <ArrowLeft size={14} />
              </button>
            )}
            {canMoveRight && !isClosed && (
              <button
                type="button"
                aria-label={"ย้ายดีล " + deal.title + " ไปขั้นถัดไป"}
                onClick={() => onMove?.(deal.id, "right")}
                className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-brand hover:bg-brand-soft"
              >
                {nextStageLabel || "ถัดไป"} <ChevronRight size={13} />
              </button>
            )}
          </div>
        </article>
      </div>
    );
  }),
);
