import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Mail, Phone, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import CustomerForm from '../components/customers/CustomerForm';
import CustomerPanel from '../components/customers/CustomerPanel';
import ImportCustomersDialog from '../components/customers/ImportCustomersDialog';
import { healthOf, lifetimeValue } from '../components/customers/health';
import PageHeader from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import CompanyTile from '../components/ui/CompanyTile';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { Dialog, DialogContent, DialogTitle } from '../components/ui/Dialog';
import { useToast } from '../components/ui/Toast';
import { useAccessGuard } from '../hooks/useAccessGuard';
import { useActivities } from '../hooks/useActivities';
import { useCreateCustomer, useCustomers, useDeleteCustomer, useUpdateCustomer } from '../hooks/useCustomers';
import { useDeals } from '../hooks/useDeals';
import { formatCurrency } from '../lib/formatters';
import { cn } from '../lib/utils';
import { buildCustomerHealth, suggestTierUpgrade } from '../utils/customerIntelligence';
import { downloadCsv } from '../utils/exportUtils';
import { runInBatches } from '../utils/runInBatches';
import { toISODate } from '../utils/workQueue';

const GRADES = {
  A: 'ลูกค้าหลัก',
  B: 'มีศักยภาพ',
  C: 'ทั่วไป',
  D: 'ต้องฟื้นฟู',
};

function HealthBar({ customer, className }) {
  return (
    <div className={cn('h-1 overflow-hidden rounded-full bg-ink/[0.08]', className)}>
      <div className={cn('h-full rounded-full', healthOf(customer).bar)} style={{ width: `${Math.max(0, Math.min(100, customer.health?.score || 0))}%` }} />
    </div>
  );
}

function CustomerCard({ customer, onOpen }) {
  const health = healthOf(customer);
  const upgrade = suggestTierUpgrade(customer.dealStats?.wonValue || 0, customer.tier);
  return (
    <button type="button" onClick={() => onOpen(customer)} className="card block w-full min-w-0 p-4 text-left max-md:rounded-none max-md:border-x-0 max-md:border-t-0 max-md:px-0 transition-shadow hover:shadow-lift">
      <span className="flex items-start gap-3">
        <CompanyTile name={customer.company || customer.name} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-[15px] font-medium text-ink">{customer.company || customer.name}</span>
            <span className="shrink-0 text-[15px] font-medium tabular-nums text-ink">{formatCurrency(lifetimeValue(customer))}</span>
          </span>
          <span className="mt-0.5 flex items-baseline justify-between gap-3 text-[13px] text-ink-3">
            <span className="truncate">{customer.company && customer.name !== customer.company ? customer.name : customer.industry || customer.tier}</span>
            <span className="shrink-0">{customer.dealStats.total} ดีล</span>
          </span>
        </span>
      </span>
      <span className="mt-3 flex items-center gap-3">
        <HealthBar customer={customer} className="flex-1" />
        <span className={cn('text-xs', health.text)}>{health.label}</span>
      </span>
      {upgrade?.shouldUpgrade && <span className="mt-2 block text-xs text-ink-2">ยอดซื้อถึงเกณฑ์ {upgrade.suggestedTier} แล้ว</span>}
    </button>
  );
}

function CustomerRow({ customer, onOpen, onSelect, isSelected }) {
  const health = healthOf(customer);
  return (
    <tr className={cn('cursor-pointer transition-colors', isSelected ? 'bg-tint' : 'hover:bg-sunken/70')} onClick={() => onOpen(customer)}>
      <td className="w-10 py-3" onClick={(e) => e.stopPropagation()}>
        <input type="checkbox" aria-label={`เลือก ${customer.name}`} checked={isSelected} onChange={() => onSelect(customer.id)} className="block h-4 w-4" />
      </td>
      <td className="max-w-[320px] px-3 py-2.5">
        <div className="flex items-center gap-3">
          <CompanyTile name={customer.company || customer.name} />
          <div className="min-w-0">
            <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(customer); }} className="block max-w-full truncate text-left font-medium text-ink">
              {customer.company || customer.name}
            </button>
            {customer.company && customer.name !== customer.company && <p className="truncate text-[13px] text-ink-3">{customer.name}</p>}
          </div>
        </div>
      </td>
      <td className="px-3 py-3 text-[13px] text-ink-2">
        {customer.grade} <span className="text-ink-3">{GRADES[customer.grade]}</span>
      </td>
      <td className="px-3 py-3">
        <HealthBar customer={customer} className="w-24" />
        <p className={cn('mt-1 text-xs', health.text)}>{health.label}</p>
      </td>
      <td className="px-3 py-3 text-right font-medium text-ink">{formatCurrency(lifetimeValue(customer))}</td>
      <td className="px-3 py-3 text-right text-[13px] text-ink-2">
        {customer.dealStats.total}
        {customer.dealStats.won > 0 && <span className="text-ink-3"> (ปิดได้ {customer.dealStats.won})</span>}
      </td>
      <td className="py-2 pl-3 text-right" onClick={(e) => e.stopPropagation()}>
        <span className="inline-flex">
          {customer.phone && <a href={`tel:${customer.phone}`} aria-label={`โทรหา ${customer.name}`} title={customer.phone} className="icon-btn"><Phone size={16} /></a>}
          {customer.email && <a href={`mailto:${customer.email}`} aria-label={`ส่งอีเมลถึง ${customer.name}`} title={customer.email} className="icon-btn"><Mail size={16} /></a>}
        </span>
      </td>
    </tr>
  );
}

export default function CustomersPage() {
  const { data: customers, isLoading: customersLoading } = useCustomers();
  const { data: deals, isLoading: dealsLoading } = useDeals();
  const { data: allActivities = [] } = useActivities();
  const deleteCustomer = useDeleteCustomer();
  const deleteMany = useDeleteCustomer({ quiet: true });
  const createCustomer = useCreateCustomer();
  const updateCustomer = useUpdateCustomer();
  const { guard } = useAccessGuard();
  const toast = useToast();

  const [searchParams] = useSearchParams();
  const queryParam = searchParams.get('q') || '';
  const [searchTerm, setSearchTerm] = useState(queryParam);
  useEffect(() => setSearchTerm(queryParam), [queryParam]);
  const query = useDeferredValue(searchTerm.trim().toLowerCase());
  const [gradeFilter, setGradeFilter] = useState('all');
  const [industryFilter, setIndustryFilter] = useState('all');
  const [openId, setOpenId] = useState(null);
  const [dialog, setDialog] = useState(null); // 'add' | 'import' | 'delete' | 'bulk-delete'
  const [selectedIds, setSelectedIds] = useState([]);
  const [viewMode, setViewMode] = useState('list');
  const [sortBy, setSortBy] = useState('health');
  const [sortOrder, setSortOrder] = useState('asc');

  const enrichedCustomers = useMemo(() => {
    if (!customers) return [];
    return buildCustomerHealth(customers, deals || []);
  }, [customers, deals]);

  const gradeCounts = useMemo(() => {
    const counts = { all: enrichedCustomers.length, A: 0, B: 0, C: 0, D: 0 };
    enrichedCustomers.forEach(c => { if (c.grade && counts[c.grade] !== undefined) counts[c.grade]++; });
    return counts;
  }, [enrichedCustomers]);

  const industries = useMemo(() => {
    const set = new Set(enrichedCustomers.map(c => c.industry).filter(Boolean));
    return Array.from(set).sort();
  }, [enrichedCustomers]);

  const filteredCustomers = useMemo(() => {
    let result = enrichedCustomers;
    if (query) {
      result = result.filter((c) => [c.name, c.company, c.email, c.phone, c.industry].some((v) => (v || '').toLowerCase().includes(query)));
    }
    if (gradeFilter.startsWith('grade-')) result = result.filter(c => c.grade === gradeFilter.replace('grade-', ''));
    else if (gradeFilter !== 'all') result = result.filter(c => c.tier === gradeFilter);
    if (industryFilter !== 'all') result = result.filter(c => c.industry === industryFilter);

    result = [...result].sort((a, b) => {
      let valA, valB;
      if (sortBy === 'clv') { valA = a.dealStats.wonValue + (a.dealStats.activeValue || 0); valB = b.dealStats.wonValue + (b.dealStats.activeValue || 0); }
      else if (sortBy === 'health') { valA = a.health?.score ?? 0; valB = b.health?.score ?? 0; }
      else if (sortBy === 'date') { valA = new Date(a.updated_at || a.created_at || 0).getTime(); valB = new Date(b.updated_at || b.created_at || 0).getTime(); }
      else { valA = (a.name || '').toLowerCase(); valB = (b.name || '').toLowerCase(); }
      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
    return result;
  }, [enrichedCustomers, query, gradeFilter, industryFilter, sortBy, sortOrder]);

  const totalStats = useMemo(() => ({
    total: filteredCustomers.length,
    totalWonValue: filteredCustomers.reduce((s, c) => s + c.dealStats.wonValue, 0),
    totalActiveValue: filteredCustomers.reduce((s, c) => s + c.dealStats.activeValue, 0),
  }), [filteredCustomers]);

  const exportToCSV = () => {
    downloadCsv(filteredCustomers.map(c => ({
      'ชื่อลูกค้า': c.name || '', 'บริษัท': c.company || '', 'อีเมล': c.email || '',
      'เบอร์โทร': c.phone || '', 'อุตสาหกรรม': c.industry || '',
      'ระดับ': c.tier || '', 'เกรด': c.grade || '',
      'ความสัมพันธ์': healthOf(c).label,
      'ยอดที่ปิดได้': c.dealStats.wonValue || 0,
    })), `customers_${toISODate(new Date())}`);
  };

  const toggleSelection = (id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);

  // Rows built from deal names are not saved customers, so there is nothing to delete
  const deletable = selectedIds.filter((id) => !String(id).startsWith('deal_company_'));
  const deleteSelected = async () => {
    const { succeeded, failed } = await runInBatches(deletable, (id) => deleteMany.mutateAsync(id));
    if (succeeded.length) toast.success(`ลบลูกค้าแล้ว ${succeeded.length} ราย`);
    setSelectedIds(failed.map((f) => f.item));
  };

  const isLoading = customersLoading || dealsLoading;

  const openAddCustomer = () => guard(() => setDialog('add'));
  const openCustomer = (customer) => setOpenId(customer.id);
  // Read from the live list, so the panel shows what was just saved
  const selected = enrichedCustomers.find((c) => c.id === openId) || null;

  // Resolves with nothing when the account may not save; the upgrade dialog opens instead
  const saveNew = (form) => guard(() => createCustomer.mutateAsync(form));

  if (isLoading) return (
    <div className="space-y-3" role="status" aria-label="กำลังโหลดลูกค้า">
      <div className="skeleton-shimmer h-9 w-40 rounded-lg" />
      {Array.from({ length: 7 }).map((_, i) => <div key={i} className="skeleton-shimmer h-14 rounded-xl" />)}
    </div>
  );

  return (
    <>
      <div className="space-y-5">
        <PageHeader
          title="ลูกค้า"
          className="mb-0"
          description={`${totalStats.total} ราย · ปิดได้ ${formatCurrency(totalStats.totalWonValue)} · ยังเปิดอยู่ ${formatCurrency(totalStats.totalActiveValue)}`}
          rightContent={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setDialog('import')}><Upload size={15} /> นำเข้า</Button>
              <Button variant="ghost" size="sm" onClick={exportToCSV}><Download size={15} /> ส่งออก</Button>
              <Button size="sm" onClick={openAddCustomer}><Plus size={16} /> เพิ่มลูกค้า</Button>
            </div>
          }
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 basis-full md:basis-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" size={15} />
            <input
              aria-label="ค้นหาลูกค้า"
              placeholder="ค้นหาชื่อ บริษัท อีเมล"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="field h-9 pl-9 pr-9 text-[13px]"
            />
            {searchTerm && (
              <button type="button" aria-label="ล้างคำค้นหา" onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-3 hover:text-ink">
                <X size={14} />
              </button>
            )}
          </div>
          <select aria-label="กรองตามเกรด" value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="field h-9 w-auto min-w-0 pr-8 text-[13px] max-md:flex-1 max-md:basis-24">
            <option value="all">ทุกเกรด ({gradeCounts.all})</option>
            {Object.entries(GRADES).map(([grade, label]) => (
              <option key={grade} value={`grade-${grade}`}>{grade} {label} ({gradeCounts[grade]})</option>
            ))}
          </select>
          {industries.length > 0 && (
            <select aria-label="กรองตามอุตสาหกรรม" value={industryFilter} onChange={(e) => setIndustryFilter(e.target.value)} className="field h-9 w-auto max-w-[180px] pr-8 text-[13px]">
              <option value="all">ทุกอุตสาหกรรม</option>
              {industries.map((ind) => <option key={ind} value={ind}>{ind}</option>)}
            </select>
          )}
          <select
            aria-label="เรียงลำดับ"
            value={`${sortBy}-${sortOrder}`}
            onChange={(e) => {
              const [by, order] = e.target.value.split('-');
              setSortBy(by);
              setSortOrder(order);
            }}
            className="field h-9 w-auto min-w-0 pr-8 text-[13px] max-md:flex-1 max-md:basis-24"
          >
            <option value="health-asc">ต้องดูแลก่อน</option>
            <option value="clv-desc">มูลค่ามากไปน้อย</option>
            <option value="clv-asc">มูลค่าน้อยไปมาก</option>
            <option value="health-desc">ความสัมพันธ์ดีสุด</option>
            <option value="name-asc">ชื่อ ก-ฮ</option>
            <option value="name-desc">ชื่อ ฮ-ก</option>
            <option value="date-desc">อัปเดตล่าสุด</option>
          </select>
          <div className="seg hidden md:inline-flex" role="group" aria-label="รูปแบบการแสดงผล">
            <button type="button" aria-pressed={viewMode === 'list'} onClick={() => setViewMode('list')}>ตาราง</button>
            <button type="button" aria-pressed={viewMode === 'grid'} onClick={() => setViewMode('grid')}>การ์ด</button>
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center justify-between rounded-xl bg-brand-soft py-2 pl-4 pr-2 text-sm text-ink">
            เลือกแล้ว {selectedIds.length} ราย
            <span className="flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>ยกเลิก</Button>
              <Button variant="ghost" size="sm" onClick={() => guard(() => setDialog('bulk-delete'))} className="text-bad hover:text-bad" disabled={!deletable.length}><Trash2 size={15} /> ลบที่เลือก</Button>
            </span>
          </div>
        )}

        {filteredCustomers.length > 0 && (
          <>
            <div className={cn('grid md:grid-cols-2 md:gap-3 xl:grid-cols-3', viewMode === 'list' && 'md:hidden')}>
              {filteredCustomers.map((customer) => <CustomerCard key={customer.id} customer={customer} onOpen={openCustomer} />)}
            </div>
            {viewMode === 'list' && (
              <div className="table-open hidden md:block">
                <table className="text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="w-10 py-3">
                        <input
                          type="checkbox"
                          aria-label="เลือกลูกค้าทั้งหมด"
                          checked={selectedIds.length === filteredCustomers.length}
                          onChange={(e) => setSelectedIds(e.target.checked ? filteredCustomers.map((c) => c.id) : [])}
                          className="block h-4 w-4"
                        />
                      </th>
                      <th className="px-3 py-3">ลูกค้า</th>
                      <th className="px-3 py-3">เกรด</th>
                      <th className="px-3 py-3">ความสัมพันธ์</th>
                      <th className="px-3 py-3 !text-right">มูลค่ารวม</th>
                      <th className="px-3 py-3 !text-right">ดีล</th>
                      <th className="py-3 pl-3" aria-label="ติดต่อ" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredCustomers.map((customer) => (
                      <CustomerRow key={customer.id} customer={customer} onOpen={openCustomer} onSelect={toggleSelection} isSelected={selectedIds.includes(customer.id)} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {filteredCustomers.length === 0 && (
          <div className="card px-6 py-14 text-center">
            <p className="font-medium text-ink">{enrichedCustomers.length ? 'ไม่พบลูกค้าที่ตรงกับตัวกรอง' : 'ยังไม่มีลูกค้า'}</p>
            <p className="mt-1 text-[13px] text-ink-3">
              {enrichedCustomers.length ? 'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง' : 'เพิ่มทีละราย หรือนำเข้าจากไฟล์ CSV'}
            </p>
            <Button
              size="sm"
              variant={enrichedCustomers.length ? 'outline' : 'default'}
              className="mt-4"
              onClick={() => {
                if (!enrichedCustomers.length) return openAddCustomer();
                setSearchTerm('');
                setGradeFilter('all');
                setIndustryFilter('all');
              }}
            >
              {enrichedCustomers.length ? 'ล้างตัวกรอง' : 'เพิ่มลูกค้า'}
            </Button>
          </div>
        )}
      </div>

      <CustomerPanel
        customer={selected}
        activities={allActivities}
        onClose={() => setOpenId(null)}
        onSave={(form) => guard(() => updateCustomer.mutateAsync({ id: selected.id, ...form }))}
        onCreate={async (form) => {
          const created = await saveNew(form);
          if (created?.id) setOpenId(created.id);
        }}
        onRequestDelete={() => setDialog('delete')}
      />

      <ImportCustomersDialog open={dialog === 'import'} onOpenChange={(open) => !open && setDialog(null)} existing={customers || []} />

      <Dialog open={dialog === 'add'} onOpenChange={(open) => !open && setDialog(null)} className="max-w-lg">
        <DialogContent className="p-5 md:p-6">
          <DialogTitle className="mb-5">เพิ่มลูกค้า</DialogTitle>
          {dialog === 'add' && (
            <CustomerForm
              saveLabel="เพิ่มลูกค้า"
              onCancel={() => setDialog(null)}
              onSave={async (form) => { if (await saveNew(form)) setDialog(null); }}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => !open && setDialog(null)}
        title={`ลบ ${selected?.company || selected?.name || 'ลูกค้า'}`}
        description="ลูกค้ารายนี้และผู้ติดต่อจะหายไปจากรายการ ดีลของลูกค้ายังอยู่ครบ"
        confirmLabel="ลบลูกค้า"
        onConfirm={async () => {
          await deleteCustomer.mutateAsync(selected.id);
          setOpenId(null);
        }}
      />
      <ConfirmDialog
        open={dialog === 'bulk-delete'}
        onOpenChange={(open) => !open && setDialog(null)}
        title={`ลบลูกค้า ${deletable.length} ราย`}
        description="ลูกค้าและผู้ติดต่อจะหายไปจากรายการ ดีลของลูกค้ายังอยู่ครบ"
        confirmLabel="ลบลูกค้า"
        onConfirm={deleteSelected}
      />
    </>
  );
}
