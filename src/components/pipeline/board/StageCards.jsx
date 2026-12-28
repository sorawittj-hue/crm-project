import { forwardRef, memo, useMemo } from "react";
import { Draggable } from "@hello-pangea/dnd";
import { ArrowRight, Sparkles, Star } from "lucide-react";
import CompanyTile from "../../ui/CompanyTile";
import { STAGE_LABELS } from "../../../lib/constants";
import { formatFullCurrency as formatCurrency } from "../../../lib/formatters";
import { cn } from "../../../lib/utils";
import ActivityButton from "./ActivityButton";
import { getCloseDateUrgency, normalizeDealForIntelligence } from "../../../utils/salesIntelligence";
import { companyInitials } from '../../../lib/companyMark';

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
    pendingActivities,
    owners,
    onUpdateDeal,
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
                  deal={deal}
                  isSelected={selectedDealId === deal.id}
                  isPinned={pinnedDealIds.includes(deal.id)}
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
                  pending={pendingActivities?.get(deal.id)}
                  activitiesLoaded={!!pendingActivities}
                  owner={owners?.get(deal.assigned_to)}
                  onUpdateDeal={onUpdateDeal}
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
      canMoveRight,
      nextStageLabel,
      onSelect,
      onClick,
      onPin,
      onMove,
      onSnooze,
      onOpenAi,
      pending,
      activitiesLoaded,
      owner,
      onUpdateDeal,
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

    const name = deal.company || deal.title || "ไม่ระบุชื่อ";
    const tool = "flex h-7 w-7 items-center justify-center rounded-md text-ink-2 hover:bg-sunken hover:text-ink";

    return (
      <div ref={ref} {...draggableProps}>
        <article
          {...dragHandleProps}
          // The handle says it is a button, which would hide the real buttons inside from a screen reader
          role={dragHandleProps ? "group" : undefined}
          aria-roledescription={dragHandleProps ? "การ์ดที่ลากได้" : undefined}
          aria-label={`${name} ${formatCurrency(deal.value)}`}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.target !== e.currentTarget) return;
            // The panel takes the focus at once, and the rest of this key press would land on its first button
            e.preventDefault();
            openDeal();
          }}
          onClick={openDeal}
          className={cn(
            "group relative select-none rounded-xl border bg-surface px-3 pb-2.5 pt-3 transition-shadow cursor-grab active:cursor-grabbing",
            isDragging
              ? "border-brand shadow-drag"
              : isSelected || isPinned
                ? "border-brand"
                : "border-line hover:shadow-lift",
          )}
        >
          <div className="flex items-start gap-2.5">
            <CompanyTile name={name} size="sm" className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-2 text-sm font-medium leading-snug text-ink">
                {isPinned && <Star size={12} fill="currentColor" className="-mt-0.5 mr-1 inline text-chart" aria-hidden="true" />}
                {name}
              </h3>
              {deal.company && deal.title && deal.title !== deal.company && (
                <p className="truncate text-[13px] text-ink-3">{deal.title}</p>
              )}
            </div>
          </div>

          {!isClosed && (
            <p className="mt-2 flex items-center gap-1.5 text-xs">
              <span className={cn("shrink-0", isOverdue ? "rounded bg-bad-soft px-1.5 font-medium text-bad" : "text-ink-3")}>
                {timing}
              </span>
              {isOverdue && onSnooze ? (
                <button
                  type="button"
                  aria-label={"เลื่อนวันปิด " + deal.title + " เป็นอีก 7 วันจากวันนี้"}
                  title="เลื่อนวันปิดเป็นอีก 7 วันจากวันนี้"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSnooze(deal.id, 7);
                  }}
                  className="truncate link"
                >
                  เลื่อน 7 วัน
                </button>
              ) : (
                deal.next_step && <span className="truncate text-ink-2">· {deal.next_step}</span>
              )}
            </p>
          )}

          <div className="mt-1.5 flex min-h-6 items-center gap-2">
            {owner && (
              <span title={owner.name} className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sunken text-[10px] font-medium text-ink-2">
                {companyInitials(owner.name)}
              </span>
            )}
            <strong className="text-sm font-medium tabular-nums text-ink">
              {formatCurrency(deal.value)}
            </strong>
            {!isClosed && <span className="text-xs tabular-nums text-ink-3 group-hover:invisible" title="โอกาสปิด">{prob}%</span>}
            {deal.stage === "won" && deal.sheet_pending && <span className="text-xs text-ink-3 group-hover:invisible" title="ยังไม่ได้พิมพ์ลงไฟล์ Excel">รอลงไฟล์</span>}
            <span className="flex-1" />
            {!isClosed && activitiesLoaded && !isDragging && (
              <ActivityButton deal={deal} pending={pending} onUpdate={onUpdateDeal} />
            )}
          </div>

          {/* Kept off the name, so a click there always opens the deal. Shown on hover or keyboard focus. On touch, a tap opens the deal, which has the same actions. */}
          <div
            className={cn(
              "pointer-events-none absolute bottom-2.5 flex bg-surface pl-1 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-visible:pointer-events-auto group-focus-visible:opacity-100 group-has-[:focus-visible]:pointer-events-auto group-has-[:focus-visible]:opacity-100",
              isClosed ? "right-2" : "right-10",
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" aria-pressed={isPinned} aria-label={(isPinned ? "เลิกปักหมุด " : "ปักหมุด ") + deal.title} title={isPinned ? "เลิกปักหมุด" : "ปักหมุด"} onClick={() => onPin?.(deal.id)} className={cn(tool, isPinned && "text-brand-ink")}>
              <Star size={14} fill={isPinned ? "currentColor" : "none"} />
            </button>
            {onOpenAi && !isClosed && (
              <button type="button" aria-label={"ร่างข้อความติดตาม " + deal.title} title="ร่างข้อความติดตามด้วย AI" onClick={() => onOpenAi(deal)} className={tool}>
                <Sparkles size={14} />
              </button>
            )}
            {canMoveRight && !isClosed && (
              <button type="button" aria-label={"ย้ายดีล " + deal.title + " ไปขั้น" + (nextStageLabel || "ถัดไป")} title={"ย้ายไป " + (nextStageLabel || "ขั้นถัดไป")} onClick={() => onMove?.(deal.id, "right")} className={tool}>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </article>
      </div>
    );
  }),
);
