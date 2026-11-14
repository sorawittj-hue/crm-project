import { useState } from 'react';
import { Dialog, DialogHeader, DialogTitle, DialogContent } from './ui/Dialog';
import { Button } from './ui/Button';
import { Upload, FileText, AlertCircle } from 'lucide-react';

export default function CustomerCSVImport({ open, onOpenChange, onImportSuccess }) {
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleImport = async () => {
    if (!file) return;
    setIsUploading(true);
    // Simulate parsing and importing
    setTimeout(() => {
      setIsUploading(false);
      setFile(null);
      onOpenChange(false);
      if (onImportSuccess) onImportSuccess();
    }, 1500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-[28px] p-6 bg-[#FAF9F5] dark:bg-[#1A1B1F] border border-slate-200/80 dark:border-white/10 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Upload className="text-[#92400E] dark:text-[#FACC15]" /> นำเข้าข้อมูลลูกค้า (CSV)
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="border-2 border-dashed border-slate-200 dark:border-white/10 rounded-2xl p-8 flex flex-col items-center justify-center text-center hover:bg-white dark:hover:bg-white/[0.02] transition-colors">
            <input
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="hidden"
              id="csv-upload"
            />
            <label htmlFor="csv-upload" className="cursor-pointer flex flex-col items-center gap-3">
              <div className="w-12 h-12 bg-[#FEF9C3] dark:bg-[#FACC15]/20 text-[#92400E] dark:text-[#FACC15] rounded-full flex items-center justify-center">
                <FileText size={24} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">คลิกเพื่อเลือกไฟล์ CSV</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">รองรับไฟล์ .csv ขนาดไม่เกิน 5MB</p>
              </div>
            </label>
          </div>
          
          {file && (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-800/40 rounded-xl p-3 flex items-center justify-between text-sm">
              <span className="text-emerald-700 dark:text-emerald-300 font-medium truncate flex-1">{file.name}</span>
              <span className="text-emerald-600 dark:text-emerald-400 text-xs bg-emerald-100 dark:bg-emerald-900/50 px-2 py-1 rounded-lg">{(file.size / 1024).toFixed(1)} KB</span>
            </div>
          )}
          
          <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-800/40 p-3 rounded-xl flex items-start gap-2 text-xs text-blue-700 dark:text-blue-300">
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <p>คอลัมน์ที่รองรับ: ชื่อลูกค้า, บริษัท, อีเมล, เบอร์โทร, อุตสาหกรรม (สามารถดาวน์โหลด Template ได้)</p>
          </div>
        </div>
        
        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-white/10">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-full border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer">
            ยกเลิก
          </Button>
          <Button 
            onClick={handleImport} 
            disabled={!file || isUploading}
            className="rounded-full bg-[#222326] hover:bg-[#18181A] dark:bg-[#FACC15] dark:hover:bg-[#EAB308] text-white dark:text-[#18181A] min-w-[120px] cursor-pointer"
          >
            {isUploading ? 'กำลังนำเข้า...' : 'เริ่มนำเข้าข้อมูล'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
