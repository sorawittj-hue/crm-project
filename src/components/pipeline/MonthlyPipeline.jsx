import { useState, useMemo, useCallback, useEffect } from 'react';

import DealDetailSidebar, { DealPanel } from './DealDetailSidebar';
import { useTeam } from '../../hooks/useTeam';
import PipelineHeader from './PipelineHeader';
import PipelineBoard from './PipelineBoard';
import OverdueBoard from './OverdueBoard';
import RenewalsBoard from './RenewalsBoard';
import { useCustomers } from '../../hooks/useCustomers';
import { useSalesSheet } from '../../hooks/useSalesSheet';
import { useSheetCheck } from '../../hooks/useSheetCheck';
import { useAppStore } from '../../store/useAppStore';
import { parseYearMonth } from '../../lib/utils';
import { buildCloseUpdates } from '../../utils/closeDeal';
import { sheetMonths } from '../../utils/salesSheet';
import ConfirmDialog from '../ui/ConfirmDialog';
import WinLossModal from './WinLossModal';

export default function MonthlyPipeline({
  deals,
  onAddDeal,
  onUpdateDeal,
  onDeleteDeal,
  selectedMonth: parentSelectedMonth,
  selectedYear: parentSelectedYear,
  onMonthChange,
  onYearChange,
  // Global deal selection from notification clicks or dashboard
  pendingOpenDeal,
  onPendingOpenDealHandled,
  viewMode = 'pipeline',
  initialFilter = 'all',
  onFilterChange,
  onDeleteDeals,
  displayMode = 'kanban',
  onBulkDealAction,
  bulkProgress,
}) {
  const { data: teamMembers } = useTeam();
  const { data: customers } = useCustomers();
  const { monthlyTarget } = useAppStore();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // States for sub-dialogs lifted from DealDetailSidebar
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [winLossState, setWinLossState] = useState({ open: false, targetStage: null, deal: null });

  // Keep the opened deal by id so the panel always shows the saved values.
  // The snapshot covers a deal that a search filter has just hidden.
  const [openedDeal, setOpenedDeal] = useState(null);
  const visibleDeal = (openedDeal && deals?.find((d) => d.id === openedDeal.id)) || openedDeal;

  const [localMonth, setLocalMonth] = useState(new Date().getMonth());
  const [localYear, setLocalYear] = useState(new Date().getFullYear());

  const selectedMonth = parentSelectedMonth !== undefined ? parentSelectedMonth : localMonth;
  const selectedYear = parentSelectedYear !== undefined ? parentSelectedYear : localYear;

  const { data: sheet } = useSalesSheet(selectedYear);
  const fileMonth = sheetMonths(sheet, 'mine')?.[selectedMonth];
  const fileCheck = useSheetCheck(selectedYear)?.months;

  // Open a specific deal when triggered from notification or dashboard
  useEffect(() => {
    if (pendingOpenDeal) {
      setOpenedDeal(pendingOpenDeal);
      setIsSidebarOpen(true);
      onPendingOpenDealHandled?.();
    }
  }, [pendingOpenDeal, onPendingOpenDealHandled]);

  // A new deal may be due in another month. Turn the board there, or it would seem lost.
  const createdDeal = useAppStore((s) => s.createdDeal);
  const setMonth = onMonthChange || setLocalMonth;
  const setYear = onYearChange || setLocalYear;
  useEffect(() => {
    if (!createdDeal) return;
    useAppStore.getState().setCreatedDeal(null);
    const parsed = parseYearMonth(createdDeal.actual_close_date || createdDeal.expected_close_date);
    if (!parsed) return;
    setMonth(parsed.month);
    setYear(parsed.year);
  }, [createdDeal, setMonth, setYear]);

  // ── KPI stats ──────────────────────────────────────────────────────────────
  // Use actual_close_date for won deals to measure monthly revenue correctly.
  // Active deal count is total in-flight deals (regardless of creation month).
  const { monthlyTotal, monthlyCount, lastMonthTotal, atRiskValue, atRiskCount, weightedPipelineValue } = useMemo(() => {
    const allDeals = deals || [];
    // eslint-disable-next-line react-hooks/purity
    const nowMs = Date.now();

    const isInMonth = (raw, m, y) => {
      const parsed = parseYearMonth(raw);
      return parsed ? parsed.month === m && parsed.year === y : false;
    };

    const lm = selectedMonth === 0 ? 11 : selectedMonth - 1;
    const ly = selectedMonth === 0 ? selectedYear - 1 : selectedYear;

    const wonThisMonth = allDeals.filter(d =>
      d.stage === 'won' &&
      isInMonth(d.actual_close_date || d.updated_at || d.created_at, selectedMonth, selectedYear)
    );
    const wonPrevMonth = allDeals.filter(d =>
      d.stage === 'won' &&
      isInMonth(d.actual_close_date || d.updated_at || d.created_at, lm, ly)
    );

    // Calculate at risk deals: agingDays > 7 and stage is not won/lost
    const atRiskDeals = allDeals.filter(d => {
      if (['won', 'lost'].includes(d.stage)) return false;
      const createdRaw = d.createdAt || d.created_at;
      const createdMs = createdRaw ? new Date(createdRaw).getTime() : nowMs;
      const agingDays = Math.floor((nowMs - createdMs) / 86_400_000);
      return agingDays > 7;
    });

    const activeDeals = allDeals.filter(d => !['won', 'lost'].includes(d.stage));
    const weightedPipelineValue = activeDeals.reduce((s, d) => s + (Number(d.value) * (Number(d.probability) || 0) / 100), 0);

    return {
      monthlyTotal: wonThisMonth.reduce((s, d) => s + (Number(d.value) || 0), 0),
      monthlyCount: wonThisMonth.length,
      lastMonthTotal: wonPrevMonth.reduce((s, d) => s + (Number(d.value) || 0), 0),
      atRiskValue: atRiskDeals.reduce((s, d) => s + (Number(d.value) || 0), 0),
      atRiskCount: atRiskDeals.length,
      weightedPipelineValue,
    };
  }, [deals, selectedMonth, selectedYear]);

  const totalDeals = deals?.length || 0;

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleDealClick = useCallback((deal) => {
    setOpenedDeal(deal);
    setIsSidebarOpen(true);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    onDeleteDeal(confirmDeleteId);
    setIsSidebarOpen(false);
  }, [confirmDeleteId, onDeleteDeal]);

  const handleConfirmWinLoss = useCallback((answer) => {
    const { deal, targetStage } = winLossState;
    if (!deal) return;
    onUpdateDeal(deal.id, buildCloseUpdates(deal, targetStage, answer));
    setWinLossState({ open: false, targetStage: null, deal: null });
    setIsSidebarOpen(false);
  }, [winLossState, onUpdateDeal]);

  const panelProps = (deal) => ({
    onUpdate: onUpdateDeal,
    teamMembers: teamMembers || [],
    onClose: () => setIsSidebarOpen(false),
    onRequestDelete: () => { setOpenedDeal(deal); setConfirmDeleteId(deal.id); },
    onRequestCloseStage: (targetStage) => setWinLossState({ open: true, targetStage, deal }),
    onRequestCloneDeal: async (copy) => { if (onAddDeal) await onAddDeal(copy); },
  });

  return (
    <div className="space-y-5">
      {viewMode === 'pipeline' && <PipelineHeader
        deals={deals}
        selectedMonth={selectedMonth}
        selectedYear={selectedYear}
        onMonthChange={setMonth}
        onYearChange={setYear}
        monthlyTotal={monthlyTotal}
        monthlyCount={monthlyCount}
        totalDeals={totalDeals}
        monthlyTarget={monthlyTarget || 0}
        fileMonth={fileMonth?.amount != null && fileMonth.target > 0 ? fileMonth : null}
        waitingTotal={fileCheck?.[selectedMonth].waitingTotal}
        lastMonthTotal={lastMonthTotal}
        atRiskValue={atRiskValue}
        atRiskCount={atRiskCount}
        weightedPipelineValue={weightedPipelineValue}
        onAddDeal={onAddDeal}
      />}

      <div className="min-h-[560px]">
        {viewMode === 'overdue' ? (
          <OverdueBoard deals={deals || []} onDealClick={handleDealClick} onBulkDealAction={onBulkDealAction} bulkProgress={bulkProgress} />
        ) : viewMode === 'renewals' ? (
          <RenewalsBoard 
            deals={deals} 
            customers={customers} 
            onDealClick={handleDealClick} 
          />
        ) : (
          <PipelineBoard
            deals={deals || []}
            onDealClick={handleDealClick}
            onUpdateDeal={onUpdateDeal}
            onAddDeal={onAddDeal}
            teamMembers={teamMembers}
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
            initialFilter={initialFilter}
            onFilterChange={onFilterChange}
            onDeleteDeals={onDeleteDeals}
            controlledViewMode={displayMode}
            onBulkDealAction={onBulkDealAction}
            bulkProgress={bulkProgress}
            renderDeal={(deal) => <DealPanel key={deal.id} inline deal={deal} {...panelProps(deal)} />}
          />
        )}
      </div>

      {/* SIDE DRAWER FOR DEAL DETAILS */}
      <DealDetailSidebar
        isOpen={isSidebarOpen}
        deal={visibleDeal}
        {...panelProps(visibleDeal)}
      />

      {/* CONFIRM DELETE DIALOG (Lifted) */}
      <ConfirmDialog
        open={!!confirmDeleteId}
        onOpenChange={(v) => !v && setConfirmDeleteId(null)}
        title={`ลบ ${visibleDeal?.title || 'ดีลนี้'}?`}
        description="ดีลนี้จะหายจากบอร์ด รายงาน และยอดขาย"
        confirmLabel="ลบดีล"
        onConfirm={handleConfirmDelete}
      />

      {/* WIN / LOSS REASON MODAL (Lifted) */}
      <WinLossModal
        open={winLossState.open}
        targetStage={winLossState.targetStage}
        deal={winLossState.deal}
        onClose={() => setWinLossState({ open: false, targetStage: null, deal: null })}
        onConfirm={handleConfirmWinLoss}
      />
    </div>
  );
}
