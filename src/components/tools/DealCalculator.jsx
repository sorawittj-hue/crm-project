import { useState } from 'react';
import { formatCurrency } from '../../lib/formatters';
import { dealProfit, priceForMargin } from '../../utils/toolMath';
import { Answer, NumberField } from './fields';

const percent = (value) => (value === null ? '–' : `${value.toFixed(1)}%`);

export default function DealCalculator() {
  const [value, setValue] = useState('');
  const [cost, setCost] = useState('');
  const [probability, setProbability] = useState('70');
  const [months, setMonths] = useState('3');
  const [margin, setMargin] = useState('20');

  const result = dealProfit({ value: Number(value) || 0, cost: Number(cost) || 0, probability: Number(probability) || 0, months: Number(months) });
  const price = priceForMargin(Number(cost) || 0, Number(margin) || 0);

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <NumberField money label="ราคาขาย" unit="บาท" value={value} onChange={setValue} placeholder="1,000,000" />
        <NumberField money label="ต้นทุน" unit="บาท" value={cost} onChange={setCost} placeholder="800,000" />
        <div className="grid grid-cols-2 gap-4">
          <NumberField label="โอกาสปิด" unit="%" max="100" value={probability} onChange={setProbability} />
          <NumberField label="ระยะโครงการ" unit="เดือน" min="1" value={months} onChange={setMonths} />
        </div>
      </div>
      <div className="space-y-7" aria-live="polite">
        <Answer
          label="กำไรขั้นต้น"
          value={formatCurrency(result.profit)}
          note={result.profit < 0 ? 'ราคาขายต่ำกว่าต้นทุน' : null}
          rows={[
            ['อัตรากำไร (Margin)', percent(result.margin)],
            ['ผลตอบแทนต่อต้นทุน (ROI)', percent(result.roi)],
            [`กำไรที่คาดหวัง โอกาส ${Number(probability) || 0}%`, formatCurrency(result.expectedProfit)],
            ['ยอดขายที่คาดหวัง', formatCurrency(result.expectedRevenue)],
            ['รายได้เฉลี่ยต่อเดือน', formatCurrency(result.monthly)],
          ]}
        />
        <div className="rounded-xl bg-sunken p-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-36"><NumberField label="อยากได้กำไร" unit="%" max="99" value={margin} onChange={setMargin} /></div>
            <div className="pb-1">
              <p className="text-[13px] text-ink-3">ต้องตั้งราคาอย่างน้อย</p>
              <p className="number-display text-xl text-ink">{price === null ? 'ใส่ต้นทุนก่อน' : `฿${Math.ceil(price).toLocaleString('th-TH')}`}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
