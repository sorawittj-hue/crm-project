import { useState, useMemo, useEffect, lazy, Suspense, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDeals, useAddDeal, useAddMultipleDeals, useDeleteDeals } from '../hooks/useDeals';
import { useCustomers } from '../hooks/useCustomers';
import { useTeam } from '../hooks/useTeam';
import { useSubscription } from '../hooks/useSubscription';
import { useDebounce } from '../hooks/useDebounce';
import { useAppStore } from '../store/useAppStore';

import { useDealWorkflow } from '../hooks/useDealWorkflow';
import { useBulkDealActions } from '../hooks/useBulkDealActions';
import MonthlyPipeline from '../components/pipeline/MonthlyPipeline';
import { CalendarX2, ChevronDown, Download, KanbanSquare, List, Loader2, Mic, MoreHorizontal, Plus, RefreshCw, ScanLine, Search, SquareUser, Upload, X } from 'lucide-react';

// Lazy-load PDFImporter to avoid bundling pdfjs-dist (~5MB) in initial load
const PDFImporter = lazy(() => import('../components/pipeline/PDFImporter'));
import AddDealDialog from '../components/pipeline/AddDealDialog';
import ImportDealsDialog from '../components/pipeline/ImportDealsDialog';
import VoiceToDealModal from '../components/pipeline/VoiceToDealModal';

import { Button } from '../components/ui/Button';
import { downloadCsv } from '../utils/exportUtils';
import { overdueByMonth, toISODate } from '../utils/workQueue';
import { STAGE_LABELS } from '../lib/constants';
import PageHeader from '../components/layout/PageHeader';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/Dialog';

const VIEWS = [
  { id: 'kanban', label: 'บอร์ด', icon: KanbanSquare },
  { id: 'list', label: 'ตาราง', icon: List },
  { id: 'spotlight', label: 'ทีละดีล', icon: SquareUser },
  { id: 'renewals', label: 'ต่ออายุ', icon: RefreshCw },
];
const OVERDUE_VIEW = { id: 'overdue', label: 'เลยวันปิด', icon: CalendarX2 };
const BOARDS = ['renewals', 'overdue']; // Views that look at every month at once

export default function PipelinePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: deals, isLoading, error, refetch } = useDeals();
  const { data: customers = [] } = useCustomers();
  const { data: teamMembers = [] } = useTeam();
  const addDealMutation = useAddDeal();
  const addMultipleDealsMutation = useAddMultipleDeals();
  const deleteDealsMutation = useDeleteDeals();
  const { pendingOpenDeal, clearPendingOpenDeal, pendingNewDealCustomer, clearPendingNewDealCustomer, openPaywall, openQuickAdd } = useAppStore();
  const { shouldBlockBasic, isGuestAccount } = useSubscription();
  

  const { updateDeal: handleUpdateDeal, guard } = useDealWorkflow();

  const bulkDealActions = useBulkDealActions();
  const runBulkDealAction = bulkDealActions.run;
  const handleBulkDealAction = useCallback(async (args) => {
    if (shouldBlockBasic) {
      openPaywall(isGuestAccount ? 'default' : 'trial_ended');
      return null;
    }
    return runBulkDealAction(args);
  }, [shouldBlockBasic, openPaywall, isGuestAccount, runBulkDealAction]);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [presetCustomer, setPresetCustomer] = useState(null);
  const [isScanOpen, setIsScanOpen] = useState(false);
  const [pipelineFilter, setPipelineFilter] = useState(() => searchParams.get('filter') || (searchParams.get('owner') === 'me' ? 'my-deals' : 'all'));
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [boardType, setBoardType] = useState(() => BOARDS.includes(searchParams.get('board')) ? searchParams.get('board') : 'pipeline'); // 'pipeline' | 'renewals' | 'overdue'
  const [viewMode, setViewMode] = useState(() => ['kanban', 'spotlight', 'list'].includes(searchParams.get('view')) ? searchParams.get('view') : 'kanban'); // 'kanban' | 'spotlight' | 'list'

  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('q') || '');
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  useEffect(() => {
    const nextParams = new URLSearchParams(searchParams);
    const updateParam = (key, value, defaultValue = '') => {
      if (value && value !== defaultValue) nextParams.set(key, value);
      else nextParams.delete(key);
    };

    updateParam('q', debouncedSearchTerm);
    nextParams.delete('owner');
    updateParam('filter', pipelineFilter, 'all');
    updateParam('board', boardType, 'pipeline');
    updateParam('view', viewMode, 'kanban');
    setSearchParams(nextParams, { replace: true });
  }, [boardType, debouncedSearchTerm, pipelineFilter, searchParams, setSearchParams, viewMode]);

  useEffect(() => {
    const handleSearchShortcut = (event) => {
      if (event.key === 'Escape' && searchTerm) {
        setSearchTerm('');
      }
    };

    window.addEventListener('keydown', handleSearchShortcut);
    return () => window.removeEventListener('keydown', handleSearchShortcut);
  }, [searchTerm]);

  // "New deal" from a customer's page opens the detailed form with that customer filled in
  useEffect(() => {
    if (!pendingNewDealCustomer) return;
    setPresetCustomer(pendingNewDealCustomer);
    setIsAddModalOpen(true);
    clearPendingNewDealCustomer();
  }, [pendingNewDealCustomer, clearPendingNewDealCustomer]);

  const filteredDeals = useMemo(() => {
    let result = deals || [];
    if (debouncedSearchTerm) {
      const s = debouncedSearchTerm.toLowerCase();
      result = result.filter(d =>
        (d.title || '').toLowerCase().includes(s) ||
        (d.company || '').toLowerCase().includes(s) ||
        (d.contact || '').toLowerCase().includes(s)
      );
    }
    return result;
  }, [deals, debouncedSearchTerm]);

  const activeView = boardType === 'pipeline' ? viewMode : boardType;
  const selectView = (id) => {
    setBoardType(BOARDS.includes(id) ? id : 'pipeline');
    if (!BOARDS.includes(id)) setViewMode(id);
  };
  const hasOverdue = useMemo(() => overdueByMonth(deals || []).length > 0, [deals]);
  const views = hasOverdue || boardType === 'overdue' ? [...VIEWS, OVERDUE_VIEW] : VIEWS;

  const exportCsv = () =>
    downloadCsv(
      filteredDeals.map((d) => ({
        'ชื่อดีล': d.title || '',
        'บริษัท': d.company || '',
        'มูลค่า': d.value || 0,
        'ขั้นตอน': STAGE_LABELS[d.stage] || d.stage || '',
        'โอกาสปิด (%)': d.probability || 0,
        'วันที่สร้าง': d.created_at ? new Date(d.created_at).toLocaleDateString('th-TH') : '',
        'วันที่คาดว่าจะปิด': d.expected_close_date ? new Date(d.expected_close_date).toLocaleDateString('th-TH') : '',
      })),
      `deals_${toISODate(new Date())}`,
    );

  const menuItems = [
    { label: 'กรอกดีลแบบละเอียด', icon: Plus, onSelect: () => guard(() => setIsAddModalOpen(true)) },
    { label: 'อ่านจากใบเสนอราคา PDF', icon: ScanLine, onSelect: () => guard(() => setIsScanOpen(true)) },
    { label: 'พูดเพื่อสร้างดีล', icon: Mic, onSelect: () => guard(() => setIsVoiceModalOpen(true)) },
    { label: 'นำเข้าจาก CSV', icon: Upload, onSelect: () => guard(() => setIsImportOpen(true)) },
    { label: `ส่งออก CSV (${filteredDeals.length} ดีล)`, icon: Download, onSelect: exportCsv },
  ];

  if (isLoading) {
    return <p className="flex h-[60vh] items-center justify-center gap-2 text-sm text-ink-3"><Loader2 className="animate-spin" size={18} /> กำลังโหลดดีล</p>;
  }
  if (error) {
    return (
      <div className="card mx-auto mt-16 max-w-md p-6 text-center">
        <p className="font-semibold text-ink">โหลดดีลไม่ได้</p>
        <p className="mt-1 text-sm text-ink-2">ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง</p>
        <Button className="mt-4" variant="outline" onClick={() => refetch()}>ลองใหม่</Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="ดีล"
        className="mb-0"
        rightContent={
          <div className="flex flex-wrap items-center gap-2 max-md:w-full md:flex-nowrap">
            <div className="relative min-w-0 flex-1 basis-40 md:w-44 lg:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" size={15} />
              <input
                aria-label="กรองดีลในหน้านี้"
                placeholder="กรองด้วยชื่อหรือบริษัท"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="field h-9 pl-9 pr-9 text-[13px]"
              />
              {searchTerm && (
                <button type="button" onClick={() => setSearchTerm('')} aria-label="ล้างคำค้นหา" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-3 hover:text-ink">
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="seg max-w-full overflow-x-auto no-scrollbar max-md:order-last max-md:w-full max-md:[&>button]:flex-1" role="group" aria-label="รูปแบบการแสดงผล">
              {views.map((view) => (
                <button key={view.id} type="button" aria-pressed={activeView === view.id} onClick={() => selectView(view.id)}>
                  <view.icon size={15} className="max-md:hidden" /> {view.label}
                </button>
              ))}
            </div>
            <div className="relative flex">
              <Button size="sm" className="rounded-r-none max-md:hidden" onClick={() => openQuickAdd()}><Plus size={16} /> ดีล</Button>
              <Button size="sm" className="px-2 max-md:border max-md:border-line-strong max-md:bg-surface max-md:text-ink max-md:hover:bg-sunken md:rounded-l-none md:border-l md:border-white/30" aria-label="เพิ่มแบบอื่นและส่งออก" title="เพิ่มแบบอื่นและส่งออก" aria-expanded={isMenuOpen} aria-haspopup="menu" onClick={() => setIsMenuOpen((v) => !v)}>
                <ChevronDown size={16} className="max-md:hidden" /><MoreHorizontal size={18} className="md:hidden" />
              </Button>
              {isMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsMenuOpen(false)} />
                  <div role="menu" className="absolute right-0 top-11 z-50 w-64 rounded-xl border border-line bg-surface p-1.5 shadow-pop">
                    {menuItems.map(({ label, icon: Icon, onSelect }) => (
                      <button
                        key={label}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onSelect();
                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] text-ink hover:bg-sunken"
                      >
                        <Icon size={16} className="text-ink-3" /> {label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        }
      />

      <div id="pipeline-board">
        <MonthlyPipeline
            viewMode={boardType}
            deals={filteredDeals}
            onAddDeal={async (data) => {
              if (!data) return openQuickAdd();
              return guard(() => addDealMutation.mutateAsync(data).catch(console.error));
            }}
            onUpdateDeal={handleUpdateDeal}
            onDeleteDeal={async (id) => {
              if (shouldBlockBasic) {
                openPaywall(isGuestAccount ? 'default' : 'trial_ended');
                return;
              }
              try {
                await deleteDealsMutation.mutateAsync([id]);
              } catch (err) {
                console.error('Failed to delete deal', err); // the hook already shows the reason
              }
            }}
            onDeleteDeals={async (ids) => {
              if (shouldBlockBasic) {
                openPaywall(isGuestAccount ? 'default' : 'trial_ended');
                return;
              }
              await deleteDealsMutation.mutateAsync(ids);
            }}
            pendingOpenDeal={pendingOpenDeal}
            onPendingOpenDealHandled={clearPendingOpenDeal}
            initialFilter={pipelineFilter}
            onFilterChange={setPipelineFilter}
            displayMode={viewMode}
            onBulkDealAction={handleBulkDealAction}
            bulkProgress={bulkDealActions.progress}
          />
      </div>

      <AddDealDialog
        open={isAddModalOpen}
        onClose={() => { setIsAddModalOpen(false); setPresetCustomer(null); }}
        customer={presetCustomer}
        customers={customers}
        teamMembers={teamMembers}
        onSave={(deal) => addDealMutation.mutateAsync(deal)}
      />

      <ImportDealsDialog
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        existing={deals || []}
        onSave={async (rows) => { await addMultipleDealsMutation.mutateAsync(rows); }}
      />

      <VoiceToDealModal
        open={isVoiceModalOpen}
        onOpenChange={setIsVoiceModalOpen}
        onSaveDeal={(deal) => addDealMutation.mutateAsync(deal)}
      />

      <Dialog open={isScanOpen} onOpenChange={setIsScanOpen} className="max-w-xl">
        <DialogContent className="p-5 md:p-6">
          <DialogTitle>อ่านใบเสนอราคา PDF</DialogTitle>
          <DialogDescription className="mt-1">AI ดึงบริษัท งาน และราคามาให้ตรวจก่อนบันทึก</DialogDescription>
          <Suspense fallback={<Loader2 className="mx-auto my-16 animate-spin text-ink-3" size={22} />}>
            <PDFImporter
              onSave={async (rows) => {
                await addMultipleDealsMutation.mutateAsync(rows);
                setIsScanOpen(false);
              }}
            />
          </Suspense>
        </DialogContent>
      </Dialog>
    </div>
  );
}
