import { STAGE_LABELS } from '../../lib/constants';
import { formatCurrency, formatThaiDate } from '../../lib/formatters';
import { csvToDeals } from '../../utils/csv';
import { DEFAULT_STAGE_PROBABILITY } from '../../utils/salesIntelligence';
import CsvImportDialog from '../ui/CsvImportDialog';

const TEMPLATE = [{ ชื่อดีล: 'Server 2 เครื่อง', บริษัท: 'บริษัท ตัวอย่าง จำกัด', มูลค่า: 300000, ขั้นตอน: STAGE_LABELS.proposal, วันที่คาดว่าจะปิด: '31/12/2569', ผู้ติดต่อ: 'คุณสมชาย', เบอร์โทร: '0812345678', อีเมล: 'somchai@example.com', รายละเอียด: '' }];

export default function ImportDealsDialog({ open, onOpenChange, existing, onSave }) {
  return (
    <CsvImportDialog
      open={open}
      onOpenChange={onOpenChange}
      title="นำเข้าดีล"
      note="ใช้ไฟล์ CSV ที่มีคอลัมน์ชื่อดีลหรือบริษัท"
      unit="ดีล"
      template={TEMPLATE}
      templateName="nova-deals-template"
      columnsError={'ไม่พบคอลัมน์ "ชื่อดีล" หรือ "บริษัท" ในแถวแรกของไฟล์'}
      parse={(text) => {
        const result = csvToDeals(text, existing, STAGE_LABELS);
        if (result.error) return result;
        return {
          rows: result.deals,
          skipped: [result.duplicates && `ซ้ำกับที่มี ${result.duplicates} ดีล`, result.unnamed && `ไม่มีชื่อ ${result.unnamed} แถว`].filter(Boolean),
          warnings: [
            result.badValues && `อ่านมูลค่าไม่ได้ ${result.badValues} ดีล จะใส่เป็น 0`,
            result.badDates && `อ่านวันที่ไม่ได้ ${result.badDates} ดีล จะเว้นวันไว้`,
            result.unknownStages && `ไม่รู้จักขั้นตอน ${result.unknownStages} ดีล จะเริ่มที่${STAGE_LABELS.lead}`,
          ].filter(Boolean),
        };
      }}
      describe={(d) => [d.title, [d.company, formatCurrency(d.value), STAGE_LABELS[d.stage], d.expected_close_date && formatThaiDate(d.expected_close_date)].filter(Boolean).join(' · ')]}
      onSave={(deals) => onSave(deals.map((d) => ({ ...d, probability: DEFAULT_STAGE_PROBABILITY[d.stage] })))}
    />
  );
}
