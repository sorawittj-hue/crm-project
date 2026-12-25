import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Printer, X } from 'lucide-react';
import { useCompany } from '../../hooks/useCompany';
import { printElement } from '../../utils/printElement';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogTitle } from '../ui/Dialog';
import QuoteSheet from './QuoteSheet';

const SHEET_WIDTH = 794; // 210mm on screen

/** The sheet as it will print, scaled to fit the window. */
function Preview({ quote, seller, onEdit, onClose }) {
  const company = useCompany();
  const sheetRef = useRef(null);
  const areaRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const area = areaRef.current;
    const sheet = sheetRef.current;
    const fit = () => {
      setScale(Math.min(1, area.clientWidth / SHEET_WIDTH));
      setHeight(sheet.offsetHeight);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(area);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <DialogTitle className="min-w-0 flex-1 truncate text-[15px]">{quote.number}</DialogTitle>
        <Button variant="outline" size="sm" aria-label="แก้ไขใบเสนอราคา" onClick={onEdit}><Pencil size={15} /> <span className="max-sm:hidden">แก้ไข</span></Button>
        <Button size="sm" onClick={() => printElement(sheetRef.current, `${quote.number} ${quote.customer.company}`)}><Printer size={15} /> พิมพ์ / PDF</Button>
        <button type="button" className="icon-btn" aria-label="ปิดหน้าต่าง" onClick={onClose}><X size={18} /></button>
      </div>
      {!company.name && (
        <p className="border-b border-line bg-warn-soft px-4 py-2.5 text-[13px] text-warn">
          ยังไม่มีข้อมูลบริษัทของคุณบนเอกสาร <Link to="/settings?section=company" className="font-semibold underline">ใส่ชื่อ ที่อยู่ และโลโก้</Link>
        </p>
      )}
      <div className="bg-sunken p-3 sm:p-6">
        <div ref={areaRef} className="mx-auto overflow-hidden shadow-card" style={{ maxWidth: SHEET_WIDTH, height: height * scale || undefined }}>
          <div style={{ width: SHEET_WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <QuoteSheet ref={sheetRef} quote={quote} company={company} seller={seller} />
          </div>
        </div>
      </div>
    </>
  );
}

export default function QuotePreview({ onClose, ...rest }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} className="max-w-4xl">
      <DialogContent showCloseButton={false} className="p-0">
        <Preview {...rest} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}
