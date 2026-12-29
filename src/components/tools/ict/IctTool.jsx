import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileUp } from 'lucide-react';
import { useIctStandards } from '../../../hooks/useIctStandards';
import { useSubscription } from '../../../hooks/useSubscription';
import { Button } from '../../ui/Button';
import { RowsSkeleton } from '../../ui/Skeleton';
import IctBrowse from './IctBrowse';
import IctCheck from './IctCheck';
import IctUpdateDialog from './IctUpdateDialog';

// `item`: the number of the item to compare with, or null for the best match
const NEW_PRODUCT = { text: '', price: '', kind: '', cpu: '', item: null, edits: {} };

/** The government's ICT price standard: check a product against it, or read it. */
export default function IctTool() {
  const [params, setParams] = useSearchParams();
  const { data, isLoading, isError, refetch } = useIctStandards();
  const { isAdmin, isGuestAccount } = useSubscription();
  const [picked, setPicked] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [product, setProduct] = useState(NEW_PRODUCT);

  if (isLoading) return <RowsSkeleton rows={6} />;
  if (isError || !data) return <p className="text-sm text-ink-2">เปิดเกณฑ์ไม่ได้ <button type="button" className="link" onClick={() => refetch()}>ลองใหม่</button></p>;

  const { editions, failed } = data;
  const standard = editions.find((e) => e.key === picked) || editions[0];
  const view = params.get('view') === 'list' ? 'list' : 'check';
  const go = (changes, options = { replace: true }) => setParams((before) => {
    const next = new URLSearchParams(before);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    return next;
  }, options);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          {editions.length > 1 ? (
            <select aria-label="ฉบับของเกณฑ์" value={standard.key} onChange={(e) => setPicked(e.target.value)} className="field h-10 w-auto pr-8 font-medium">
              {editions.map((e, i) => <option key={e.key} value={e.key}>ฉบับ{e.label}{i === 0 ? ' (ล่าสุด)' : ''}</option>)}
            </select>
          ) : <p className="text-sm font-medium text-ink">ฉบับ{standard.label}</p>}
          <p className="mt-0.5 text-[13px] text-ink-3">{standard.items.length} รายการ{standard.announced && ` · ประกาศ ${standard.announced}`}</p>
        </div>
        {(isAdmin || isGuestAccount) && (
          <Button variant="outline" onClick={() => setUpdating(true)}><FileUp size={16} /> อัปเดตไฟล์เกณฑ์</Button>
        )}
      </div>
      {failed && <p role="status" className="text-[13px] text-warn">โหลดฉบับที่อัปเดตไว้ไม่ได้ ตอนนี้ใช้ฉบับที่มากับแอป</p>}

      <div className="seg" role="group" aria-label="มุมมอง">
        <button type="button" aria-pressed={view === 'check'} onClick={() => go({ view: null, item: null })}>เช็กสเปกสินค้า</button>
        <button type="button" aria-pressed={view === 'list'} onClick={() => go({ view: 'list' })}>เปิดดูเกณฑ์</button>
      </div>

      {view === 'check'
        ? <IctCheck key={standard.key} standard={standard} product={product} onChange={(changes) => setProduct((p) => ({ ...p, ...changes }))} onClear={() => setProduct(NEW_PRODUCT)} />
        : (
          <IctBrowse
            standard={standard}
            kind={params.get('kind') || ''}
            itemNo={Number(params.get('item')) || null}
            onKind={(kind) => go({ kind, item: null })}
            onItem={(no) => go({ item: no && String(no) }, { replace: !no || Boolean(params.get('item')) })}
            onCheck={(no, kind) => { setProduct((p) => ({ ...p, kind, item: no })); go({ view: null, item: null }); }}
          />
        )}

      <IctUpdateDialog open={updating} onClose={() => setUpdating(false)} editions={editions} onSaved={() => setPicked(null)} />
    </div>
  );
}
