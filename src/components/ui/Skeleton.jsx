import { cn } from '../../lib/utils';

const Bone = ({ className }) => <div className={cn('skeleton-shimmer', className)} />;

/** Stands in for a list while it loads. */
export function RowsSkeleton({ rows = 4, className }) {
  return (
    <div role="status" aria-label="กำลังโหลด" className={cn('animate-appear divide-y divide-line', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-3.5">
          <Bone className="h-9 w-9 shrink-0" />
          <div className="flex-1 space-y-2"><Bone className="h-3.5 w-2/5" /><Bone className="h-3 w-1/4" /></div>
          <Bone className="h-3.5 w-16" />
        </div>
      ))}
    </div>
  );
}

const Stats = ({ count, className }) => (
  <div className={cn('grid grid-cols-2 gap-6', className)}>
    {Array.from({ length: count }, (_, i) => <div key={i} className="space-y-2.5"><Bone className="h-3 w-20" /><Bone className="h-7 w-28" /></div>)}
  </div>
);

const Chart = () => (
  <div className="flex h-56 items-end gap-3 border-b border-line pb-px">
    {['h-1/2', 'h-3/4', 'h-1/3', 'h-5/6', 'h-2/3', 'h-full', 'h-1/2', 'h-3/4'].map((height, i) => <Bone key={i} className={cn('flex-1 rounded-b-none', height)} />)}
  </div>
);

const SHAPES = {
  today: (
    <div className="grid gap-x-14 gap-y-10 xl:grid-cols-[minmax(0,1fr)_340px]">
      <RowsSkeleton rows={5} />
      <div className="hero h-56" />
    </div>
  ),
  board: (
    <>
      <Stats count={4} className="sm:grid-cols-4" />
      <div className="hidden gap-2 md:flex">
        {[3, 2, 4, 2, 1].map((cards, i) => (
          <div key={i} className="min-h-[420px] flex-1 space-y-2 rounded-2xl bg-lane p-2.5">
            <Bone className="mb-4 mt-1.5 h-4 w-24" />
            {Array.from({ length: cards }, (_, n) => <div key={n} className="space-y-2.5 rounded-xl border border-line bg-surface p-3"><Bone className="h-3.5 w-3/4" /><Bone className="h-3 w-1/2" /><Bone className="h-3.5 w-20" /></div>)}
          </div>
        ))}
      </div>
      <RowsSkeleton rows={6} className="md:hidden" />
    </>
  ),
  table: (
    <>
      <div className="flex gap-2"><Bone className="h-10 flex-1" /><Bone className="h-10 w-28" /></div>
      <RowsSkeleton rows={9} />
    </>
  ),
  sales: (
    <>
      <div className="grid gap-8 lg:grid-cols-2"><div className="hero h-44" /><Stats count={4} className="content-center" /></div>
      <Chart />
    </>
  ),
  report: (
    <>
      <Stats count={5} className="sm:grid-cols-3 lg:grid-cols-5" />
      <div className="grid gap-14 lg:grid-cols-2"><Chart /><Chart /></div>
    </>
  ),
  settings: (
    <div className="flex gap-14">
      <div className="hidden w-52 space-y-3 lg:block">{Array.from({ length: 7 }, (_, i) => <Bone key={i} className="h-7" />)}</div>
      <RowsSkeleton rows={5} className="max-w-3xl flex-1" />
    </div>
  ),
};

/** The outline of a page while its data is on the way, so nothing jumps when it arrives. */
export function PageSkeleton({ shape = 'table', title = true }) {
  return (
    <div role="status" aria-label="กำลังโหลด" className="animate-appear space-y-8">
      {title && <Bone className="h-9 w-40" />}
      {SHAPES[shape]}
    </div>
  );
}
