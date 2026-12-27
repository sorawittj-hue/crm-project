import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useActivities } from '../../hooks/useActivities';
import { useDeals } from '../../hooks/useDeals';
import { pipelineBlocks } from '../../utils/salesSheet';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/Dialog';
import { useToast } from '../ui/Toast';

const SHEET_ROWS = 300;
const EMPTY = [];

/** Open deals, ready to paste into the workbook's Pipeline sheet by hand. */
export default function PipelineCopyDialog({ open, onOpenChange, person }) {
  const { data: deals = EMPTY } = useDeals();
  const { data: activities = EMPTY } = useActivities();
  const [copied, setCopied] = useState(null);
  const { error } = useToast();
  const blocks = useMemo(() => pipelineBlocks(deals, activities, person), [deals, activities, person]);

  const copy = async (key) => {
    try {
      await navigator.clipboard.writeText(blocks[key]);
      setCopied(key);
    } catch {
      error('คัดลอกไม่ได้ เบราว์เซอร์ไม่อนุญาต');
    }
  };
  const steps = [
    ['main', 'วันที่เปิด เซลส์ ลูกค้า สินค้า มูลค่า Stage', 'วางที่คอลัมน์ B ของแถวว่างแรก'],
    ['plan', 'วันคาดปิด Next step วัน follow-up', 'วางที่คอลัมน์ J ของแถวเดียวกัน'],
  ];

  return (
    <Dialog open={open} onOpenChange={(next) => { setCopied(null); onOpenChange(next); }} className="max-w-lg">
      <DialogContent className="p-5 md:p-6">
        <DialogTitle className="pr-8">คัดลอกดีลไปวางในไฟล์</DialogTitle>
        <DialogDescription className="mt-1">
          {blocks.count ? `ดีลที่เปิดอยู่ ${blocks.count} ดีล สำหรับชีต Pipeline แอพไม่เขียนลงไฟล์ให้ คุณวางเองใน Excel` : 'ยังไม่มีดีลที่เปิดอยู่'}
        </DialogDescription>
        {blocks.count > 0 && (
          <>
            <ol className="mt-5 divide-y divide-line border-y border-line">
              {steps.map(([key, title, where], i) => (
                <li key={key} className="flex items-center gap-3 py-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-soft text-[13px] font-semibold text-brand-ink">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-ink">{title}</span>
                    <span className="block text-[13px] text-ink-3">{where}</span>
                  </span>
                  <Button variant="outline" size="sm" onClick={() => copy(key)}>{copied === key ? <Check size={15} className="text-good" /> : <Copy size={15} />} {copied === key ? 'คัดลอกแล้ว' : 'คัดลอก'}</Button>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-[13px] text-ink-3">ต้องวางสองรอบ เพราะคอลัมน์ H และ I ตรงกลางเป็นสูตร ห้ามวางทับ</p>
            {blocks.count > SHEET_ROWS && <p className="mt-2 text-[13px] text-warn">ชีตเตรียมไว้ {SHEET_ROWS} แถว ขยายตารางก่อนวาง</p>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
