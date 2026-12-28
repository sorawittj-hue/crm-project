/** "Already in the workbook?" for a sale that is being closed. Hidden for accounts without a sales file. */
export default function InFileField({ shown, checked, onChange }) {
  if (!shown) return null;
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-sunken px-3.5 py-3 text-sm text-ink">
      <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        ยอดนี้อยู่ในไฟล์ Excel แล้ว
        <span className="block text-[13px] text-ink-3">{checked ? 'นับว่าอยู่ในยอดของไฟล์ ไม่ต้องพิมพ์เพิ่ม' : 'จะไปรอที่หน้ายอดขาย พร้อมเลขที่ต้องพิมพ์ลงไฟล์'}</span>
      </span>
    </label>
  );
}
