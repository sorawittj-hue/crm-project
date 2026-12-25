import { useImportCustomers } from '../../hooks/useImportCustomers';
import { csvToCustomers } from '../../utils/csv';
import CsvImportDialog from '../ui/CsvImportDialog';

const TEMPLATE = [{ 'ชื่อลูกค้า': 'คุณสมชาย ใจดี', 'บริษัท': 'บริษัท ตัวอย่าง จำกัด', 'อีเมล': 'somchai@example.com', 'เบอร์โทร': '0812345678', 'อุตสาหกรรม': 'การผลิต', 'ระดับ': 'Silver', 'บันทึก': '' }];

export default function ImportCustomersDialog({ open, onOpenChange, existing }) {
  const importCustomers = useImportCustomers();
  return (
    <CsvImportDialog
      open={open}
      onOpenChange={onOpenChange}
      title="นำเข้าลูกค้า"
      note="ใช้ไฟล์ CSV ที่มีคอลัมน์ชื่อลูกค้าหรือบริษัท"
      unit="ราย"
      template={TEMPLATE}
      templateName="nova-customers-template"
      columnsError={'ไม่พบคอลัมน์ "ชื่อลูกค้า" หรือ "บริษัท" ในแถวแรกของไฟล์'}
      parse={(text) => {
        const result = csvToCustomers(text, existing);
        if (result.error) return result;
        return {
          rows: result.customers,
          skipped: [result.duplicates && `มีอยู่แล้ว ${result.duplicates} ราย`, result.unnamed && `ไม่มีชื่อ ${result.unnamed} แถว`].filter(Boolean),
          warnings: [result.badEmails && `อีเมลผิดรูปแบบ ${result.badEmails} ราย จะนำเข้าโดยเว้นอีเมลไว้`].filter(Boolean),
        };
      }}
      describe={(c) => [c.company || c.name, [c.company && c.name, c.phone, c.email].filter(Boolean).join(' · ') || 'ไม่มีข้อมูลติดต่อ']}
      onSave={async (customers, onProgress) => (await importCustomers.mutateAsync({ customers, onProgress })).failed.map((f) => f.item)}
    />
  );
}
