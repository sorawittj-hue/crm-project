import { useState } from 'react';
import { sizeUps } from '../../utils/toolMath';
import { Answer, NumberField, SelectField } from './fields';

const POWER_FACTORS = [
  ['0.6', 'คอมพิวเตอร์ทั่วไป (0.6)'],
  ['0.8', 'เซิร์ฟเวอร์หรือมอเตอร์ (0.8)'],
  ['0.9', 'เครื่องรุ่นใหม่ Pure Sine Wave (0.9)'],
];
const VOLTAGES = [
  ['12', '12V เครื่องเล็ก ไม่เกิน 1 kVA'],
  ['24', '24V เครื่องกลาง 1–3 kVA'],
  ['48', '48V เครื่องใหญ่ เกิน 3 kVA'],
  ['96', '96V ระดับองค์กร'],
];

export default function UPSCalculator() {
  const [watts, setWatts] = useState('500');
  const [minutes, setMinutes] = useState('30');
  const [powerFactor, setPowerFactor] = useState('0.9');
  const [voltage, setVoltage] = useState('12');
  const result = sizeUps({ watts: Number(watts), minutes: Number(minutes), powerFactor: Number(powerFactor), voltage: Number(voltage) });

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <NumberField label="โหลดรวม" unit="วัตต์" value={watts} onChange={setWatts} hint="รวมกำลังไฟของทุกเครื่องที่จะต่อ" />
        <NumberField label="ต้องสำรองไฟนาน" unit="นาที" value={minutes} onChange={setMinutes} />
        <SelectField label="ชนิดโหลด (Power Factor)" value={powerFactor} onChange={setPowerFactor} options={POWER_FACTORS} />
        <SelectField label="แรงดันชุดแบตเตอรี่" value={voltage} onChange={setVoltage} options={VOLTAGES} />
      </div>
      {result ? (
        <div className="space-y-7" aria-live="polite">
          <Answer label="ขนาด UPS ที่แนะนำ" value={result.va.toLocaleString()} unit="VA" rows={[['โหลดจริง', `${result.baseVA.toLocaleString()} VA`], ['เผื่อไว้', '25%']]} />
          <Answer
            label="แบตเตอรี่"
            value={`${result.batteries} × 12V`}
            unit={`${result.ah.toLocaleString()} Ah`}
            note={result.batteries > 1 ? 'ต่ออนุกรม ทุกลูกต้องมีความจุเท่านี้' : 'ความจุขั้นต่ำ'}
            rows={[['ประสิทธิภาพอินเวอร์เตอร์ที่ใช้คิด', '90%']]}
          />
          <p className="text-[13px] text-ink-3">เป็นค่าประมาณเบื้องต้น เวลาจริงขึ้นกับรุ่นและอายุแบตเตอรี่ ควรเทียบตารางเวลาของผู้ผลิตก่อนเสนอราคา</p>
        </div>
      ) : (
        <p className="self-center text-center text-sm text-ink-3">ใส่โหลดและเวลาที่ต้องการสำรองไฟ</p>
      )}
    </div>
  );
}
