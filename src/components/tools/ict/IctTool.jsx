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
import ProductLibrary from './ProductLibrary';
import TorView from './TorView';
import { useTorWork } from './useTorWork';

// `item`: the number of the item to compare with, or null for the best match
const NEW_PRODUCT = { text: '', price: '', kind: '', cpu: '', item: null, edits: {} };

const VIEWS = [['tor', 'แกะ TOR'], ['check', 'เช็กสินค้า'], ['products', 'คลังรุ่น'], ['list', 'เปิดดูเกณฑ์']];

/** Answers a customer's TOR, with the government's ICT price standard and the product library behind it. */
export default function IctTool() {
  const [params, setParams] = useSearchParams();
  const { data, isLoading, isError, refetch } = useIctStandards();
  const { isAdmin, isGuestAccount } = useSubscription();
  const [picked, setPicked] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [product, setProduct] = useState(NEW_PRODUCT);
  const tor = useTorWork();

  if (isLoading) return <RowsSkeleton rows={6} />;
  if (isError || !data) return <p className="text-sm text-ink-2">เปิดเกณฑ์ไม่ได้ <button type="button" className="link" onClick={() => refetch()}>ลองใหม่</button></p>;

  const { editions, failed } = data;
  const standard = editions.find((e) => e.key === picked) || editions[0];
  const view = VIEWS.find(([id]) => id === params.get('view'))?.[0] || 'tor';
  const go = (changes, options = { replace: true }) => setParams((before) => {
    const next = new URLSearchParams(before);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    return next;
  }, options);

  return (
    <div className="space-y-6">
      <div className="seg max-w-full overflow-x-auto" role="group" aria-label="มุมมอง">
        {VIEWS.map(([id, label]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => go({ view: id === 'tor' ? null : id, item: null })}>{label}</button>)}
      </div>

      {view !== 'products' && view !== 'tor' && (
        <>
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
        </>
      )}

      {view === 'tor' && <TorView key={standard.key} standard={standard} work={tor} />}
      {view === 'products' && <ProductLibrary />}
      {view === 'check' && (
        <IctCheck key={standard.key} standard={standard} product={product} onChange={(changes) => setProduct((p) => ({ ...p, ...changes }))} onClear={() => setProduct(NEW_PRODUCT)} />
      )}
      {view === 'list' && (
        <IctBrowse
          standard={standard}
          kind={params.get('kind') || ''}
          itemNo={Number(params.get('item')) || null}
          onKind={(kind) => go({ kind, item: null })}
          onItem={(no) => go({ item: no && String(no) }, { replace: !no || Boolean(params.get('item')) })}
          onCheck={(no, kind) => { setProduct((p) => ({ ...p, kind, item: no })); go({ view: 'check', item: null }); }}
        />
      )}

      <IctUpdateDialog open={updating} onClose={() => setUpdating(false)} editions={editions} onSaved={() => setPicked(null)} />
    </div>
  );
}
