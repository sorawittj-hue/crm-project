import { useDeferredValue, useMemo, useState } from 'react';
import { ExternalLink, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useAccessGuard } from '../../../hooks/useAccessGuard';
import { useDeleteProducts, useImportProducts, useProducts } from '../../../hooks/useProducts';
import { cn } from '../../../lib/utils';
import { KIND_LABEL } from '../../../utils/ictCheck';
import { parseCsv, readCsvText } from '../../../utils/csv';
import { rowsToProducts, searchProducts } from '../../../utils/products';
import { Button } from '../../ui/Button';
import ConfirmDialog from '../../ui/ConfirmDialog';
import CsvImportDialog from '../../ui/CsvImportDialog';
import { RowsSkeleton } from '../../ui/Skeleton';
import ProductDialog from './ProductDialog';
import { baht } from './ictText';

const PAGE = 40;
const TEMPLATE = [
  { รหัสสินค้า: 'ABC-123', ชื่อสินค้า: 'Notebook 14 Core Ultra 5', ยี่ห้อ: 'ตัวอย่าง', 'ราคา (ไม่รวม VAT)': 23900, CPU: 'Intel Core Ultra 5 125U', RAM: '16GB DDR5', SSD: '1TB NVMe', จอ: '14" 1920x1080', การรับประกัน: '3 ปี', ลิงก์: 'https://' },
];

async function readProducts(file) {
  if (/\.xlsx$/i.test(file.name)) {
    const { openWorkbook } = await import('../../../utils/xlsx');
    try {
      const sheets = await openWorkbook(await file.arrayBuffer());
      const read = await Promise.all(sheets.map(async (sheet) => rowsToProducts(await sheet.rows())));
      return report(read.find((r) => r.rows?.length) || read[0]);
    } catch (error) {
      throw new Error(error.code === 'protected' ? 'ไฟล์นี้ใส่รหัสไว้ เอารหัสออกก่อน' : 'เปิดไฟล์ไม่ได้ ไฟล์อาจเสีย', { cause: error });
    }
  }
  if (!/\.csv$/i.test(file.name)) throw new Error('ใช้ได้กับไฟล์ .xlsx และ .csv');
  return report(rowsToProducts(parseCsv(await readCsvText(file))));
}

function report(result) {
  if (result.error) return result;
  const { rows, unnamed, repeated } = result;
  const unknown = rows.filter((r) => r.kind === 'other').length;
  const unpriced = rows.filter((r) => !r.price).length;
  return {
    rows,
    skipped: [unnamed && `ไม่มีชื่อ ${unnamed} แถว`, repeated && `รหัสซ้ำ ${repeated} แถว`].filter(Boolean),
    warnings: [unknown && `${unknown} รายการดูไม่ออกว่าเป็นประเภทไหน แก้ได้หลังนำเข้า`, unpriced && `${unpriced} รายการไม่มีราคา`].filter(Boolean),
  };
}

function Item({ product, onEdit, onRemove }) {
  const own = product.source !== 'shop';
  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink [overflow-wrap:anywhere]">{product.name}</p>
        <p className="mt-0.5 text-[13px] text-ink-3">{[KIND_LABEL[product.kind] || 'อื่น ๆ', product.brand, product.code, !own && 'จากเว็บบริษัท'].filter(Boolean).join(' · ')}</p>
        {product.spec && <p className="mt-0.5 line-clamp-2 text-[13px] text-ink-2 [overflow-wrap:anywhere]">{product.spec.split('\n').join(' · ')}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
        <p className="text-sm tabular-nums text-ink">{product.price ? `${baht(product.price)}` : <span className="text-ink-3">ไม่มีราคา</span>}</p>
        <div className="-mr-2 flex">
          {product.url && <a href={product.url} target="_blank" rel="noreferrer" className="icon-btn" aria-label={`เปิดหน้าเว็บของ ${product.name}`}><ExternalLink size={15} /></a>}
          {own && <button type="button" className="icon-btn" aria-label={`แก้ ${product.name}`} onClick={onEdit}><Pencil size={15} /></button>}
          {own && <button type="button" className="icon-btn hover:text-bad" aria-label={`ลบ ${product.name}`} onClick={onRemove}><Trash2 size={15} /></button>}
        </div>
      </div>
    </li>
  );
}

/** Everything the person can offer: add by hand or from a price list, search, change, delete. */
export default function ProductLibrary({ children }) {
  const { data: products = [], isLoading, isError, refetch } = useProducts();
  const { guard } = useAccessGuard();
  const remove = useDeleteProducts();
  const importing = useImportProducts();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [isImportOpen, setImportOpen] = useState(false);
  const search = useDeferredValue(query);

  const kinds = useMemo(() => {
    const counts = new Map();
    products.forEach((p) => counts.set(p.kind, (counts.get(p.kind) || 0) + 1));
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [products]);
  const found = useMemo(() => searchProducts(products, search, kind).sort((a, b) => a.name.localeCompare(b.name)), [products, search, kind]);

  if (isLoading) return <RowsSkeleton rows={6} />;
  if (isError) return <p className="text-sm text-ink-2">โหลดคลังสินค้าไม่ได้ <button type="button" className="link" onClick={() => refetch()}>ลองใหม่</button></p>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-2">{products.length ? `${baht(products.length)} รุ่น · ราคาก่อน VAT` : 'เก็บรุ่นที่ขายไว้ที่นี่ แล้วระบบจะเลือกรุ่นที่ผ่าน TOR ให้'}</p>
        <div className="flex flex-wrap gap-2">
          {children}
          <Button variant="outline" onClick={() => guard(() => setImportOpen(true))}><Upload size={16} /> นำเข้า</Button>
          <Button onClick={() => guard(() => setEditing({}))}><Plus size={16} /> เพิ่มสินค้า</Button>
        </div>
      </div>

      {products.length > 0 && (
        <>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
            <label className="relative">
              <span className="sr-only">ค้นหาในคลัง</span>
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
              <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} placeholder="ค้นหาชื่อ รหัส หรือสเปก" className="field pl-9" />
            </label>
            <select aria-label="ประเภท" value={kind} onChange={(e) => { setKind(e.target.value); setShown(PAGE); }} className="field">
              <option value="">ทุกประเภท</option>
              {kinds.map(([id, count]) => <option key={id} value={id}>{KIND_LABEL[id] || 'อื่น ๆ'} ({count})</option>)}
            </select>
          </div>
          {found.length === 0 ? <p className="text-sm text-ink-2">ไม่พบสินค้าที่ค้นหา</p> : (
            <ul className={cn('divide-y divide-line border-y border-line', search !== query && 'opacity-60')}>
              {found.slice(0, shown).map((product) => <Item key={product.id} product={product} onEdit={() => guard(() => setEditing(product))} onRemove={() => guard(() => setRemoving(product))} />)}
            </ul>
          )}
          {found.length > shown && <Button variant="ghost" size="sm" onClick={() => setShown(shown + PAGE)}>ดูอีก {Math.min(PAGE, found.length - shown)} จาก {baht(found.length - shown)} รุ่น</Button>}
        </>
      )}

      {editing && <ProductDialog initial={editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={Boolean(removing)} onOpenChange={(open) => !open && setRemoving(null)}
        title={`ลบ ${removing?.name || ''}?`} description="สินค้านี้จะหายจากคลัง ใบเสนอราคาที่ออกไปแล้วไม่เปลี่ยน" confirmLabel="ลบ"
        onConfirm={() => remove.mutateAsync([removing.id])}
      />
      <CsvImportDialog
        open={isImportOpen} onOpenChange={setImportOpen}
        title="นำเข้าสินค้า" unit="รุ่น" fileTypes=".xlsx,.csv,text/csv" fileLabel="Excel หรือ CSV"
        note="ใช้ใบราคาหรือไฟล์ export จากเว็บได้เลย ขอแค่มีหัวคอลัมน์ รหัสที่มีอยู่แล้วจะถูกแทนด้วยข้อมูลใหม่"
        template={TEMPLATE} templateName="ตัวอย่างคลังสินค้า"
        columnsError="ไม่พบคอลัมน์ชื่อสินค้า ตั้งหัวคอลัมน์ว่า ชื่อสินค้า หรือ Name"
        parseFile={readProducts}
        describe={(p) => [p.name, [KIND_LABEL[p.kind] || 'อื่น ๆ', p.code, p.price && `${baht(p.price)} บาท`].filter(Boolean).join(' · ')]}
        onSave={(rows, onProgress) => importing.mutateAsync({ products: rows, onProgress })}
      />
    </div>
  );
}
