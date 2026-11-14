import { useState, useEffect, useRef, useCallback } from 'react';
import { Dialog, DialogContent } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Loader2, Mic, StopCircle, Check } from 'lucide-react';
import { parseVoiceDealText } from '../../services/ai';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

export default function VoiceToDealModal({ open, onOpenChange, onSaveDeal }) {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [parsedData, setParsedData] = useState(null);
  const [error, setError] = useState(null);
  
  const recognitionRef = useRef(null);

  // Initialize SpeechRecognition
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = true;
        recognitionRef.current.interimResults = true;
        recognitionRef.current.lang = 'th-TH'; // Default to Thai

        recognitionRef.current.onresult = (event) => {
          let currentTranscript = '';
          for (let i = 0; i < event.results.length; i++) {
            currentTranscript += event.results[i][0].transcript;
          }
          setTranscript(currentTranscript);
        };

        recognitionRef.current.onerror = (event) => {
          console.error('Speech recognition error', event.error);
          setIsRecording(false);
          setError('เกิดข้อผิดพลาดในการบันทึกเสียง: ' + event.error);
        };
      }
    }
  }, []);

  const startRecording = () => {
    if (!recognitionRef.current) {
      setError('เบราว์เซอร์ของคุณไม่รองรับการบันทึกเสียง');
      return;
    }
    setTranscript('');
    setParsedData(null);
    setError(null);
    setIsRecording(true);
    recognitionRef.current.start();
  };

  const stopRecording = useCallback(async () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsRecording(false);
    
    if (transcript.trim().length > 5) {
      await processTranscript(transcript);
    } else {
      setError('ไม่ได้ยินเสียงหรือข้อความสั้นเกินไป กรุณาลองใหม่');
    }
  }, [transcript]);

  const processTranscript = async (text) => {
    setIsProcessing(true);
    setError(null);
    try {
      const result = await parseVoiceDealText(text);
      if (result?.disabled) {
        setParsedData(null);
        setError('ฟีเจอร์ AI ปิดใช้งานชั่วคราว — จะกลับมาเร็วๆนี้');
      } else if (result) {
        setParsedData({
          title: result.title || '',
          company: result.company || '',
          value: result.value || '',
          contact: result.contact || '',
          stage: result.stage || 'lead',
          expected_close_date: result.expected_close_date || ''
        });
      } else {
        setError('ไม่สามารถแยกข้อมูลจากเสียงได้ กรุณาลองใหม่ หรือพิมพ์เอง');
      }
    } catch {
      setError('เกิดข้อผิดพลาดในการประมวลผลด้วย AI');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSave = () => {
    if (!parsedData || !parsedData.company) {
      setError('กรุณาระบุชื่อบริษัทเป็นอย่างน้อย');
      return;
    }
    onSaveDeal({
      ...parsedData,
      value: Number(parsedData.value) || 0,
      probability: 50 // Default
    });
    // Reset state
    setParsedData(null);
    setTranscript('');
    onOpenChange(false);
  };

  useEffect(() => {
    if (!open && isRecording) {
      stopRecording();
    }
  }, [open, isRecording, stopRecording]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden rounded-[28px] border border-black/[0.06] dark:border-white/[0.08] shadow-2xl">
        <div className="h-1.5 bg-[#FACC15]" />
        <div className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-[#FEF9C3] dark:bg-[#FACC15]/15 flex items-center justify-center shrink-0">
              <Mic size={18} className="text-[#222326] dark:text-[#FACC15]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#18181A] dark:text-white">Voice to Deal</h3>
              <p className="text-xs text-slate-400 mt-0.5">พูดเพื่อสร้างดีล AI จะจัดการให้</p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {!parsedData ? (
              <motion.div
                key="recording"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-6 flex flex-col items-center justify-center py-6"
              >
                {/* Visualizer / Button */}
                <button
                  onMouseDown={startRecording}
                  onMouseUp={stopRecording}
                  onTouchStart={startRecording}
                  onTouchEnd={stopRecording}
                  className={cn(
                    "w-32 h-32 rounded-full flex items-center justify-center transition-all duration-300 relative",
                    isRecording ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700/50" : "bg-[#FEF9C3]/70 hover:bg-[#FEF9C3] dark:bg-[#FACC15]/10 dark:hover:bg-[#FACC15]/20 border-[#FACC15]/50",
                    "border-4 cursor-pointer"
                  )}
                >
                  {isRecording && (
                    <div className="absolute inset-0 rounded-full animate-ping bg-rose-400 opacity-20" />
                  )}
                  {isProcessing ? (
                    <Loader2 size={40} className="text-[#222326] dark:text-[#FACC15] animate-spin" />
                  ) : isRecording ? (
                    <StopCircle size={40} className="text-rose-500" />
                  ) : (
                    <Mic size={40} className="text-[#222326] dark:text-[#FACC15]" />
                  )}
                </button>
                
                <p className="text-sm font-semibold text-slate-500 text-center">
                  {isProcessing ? "AI กำลังวิเคราะห์..." : isRecording ? "ปล่อยเพื่อหยุดบันทึก..." : "กดค้างไว้เพื่อพูด"}
                </p>

                {transcript && (
                  <div className="w-full bg-slate-50 p-4 rounded-xl text-sm text-slate-700 italic border border-slate-100 min-h-[60px] max-h-[120px] overflow-y-auto shadow-inner">
                    &quot;{transcript}&quot;
                  </div>
                )}
                
                {error && <p className="text-xs font-bold text-rose-500">{error}</p>}
              </motion.div>
            ) : (
              <motion.div
                key="preview"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="space-y-4"
              >
                <div className="bg-emerald-50 text-emerald-700 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 border border-emerald-100 mb-4">
                  <Check size={14} /> AI ดึงข้อมูลสำเร็จ กรุณาตรวจสอบก่อนบันทึก
                </div>
                
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">ชื่อบริษัท/ลูกค้า</label>
                  <Input
                    value={parsedData.company}
                    onChange={e => setParsedData({...parsedData, company: e.target.value})}
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">หัวข้อดีล</label>
                  <Input
                    value={parsedData.title}
                    onChange={e => setParsedData({...parsedData, title: e.target.value})}
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">มูลค่า (บาท)</label>
                    <Input
                      type="number"
                      value={parsedData.value}
                      onChange={e => setParsedData({...parsedData, value: e.target.value})}
                      className="h-10 rounded-xl font-bold text-[#18181A] dark:text-[#FACC15]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">วันคาดปิดดีล</label>
                    <input
                      type="date"
                      value={parsedData.expected_close_date}
                      onChange={e => setParsedData({...parsedData, expected_close_date: e.target.value})}
                      className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">ผู้ติดต่อ</label>
                  <Input
                    value={parsedData.contact}
                    onChange={e => setParsedData({...parsedData, contact: e.target.value})}
                    className="h-10 rounded-xl"
                  />
                </div>
                
                {error && <p className="text-xs font-bold text-rose-500 mt-2">{error}</p>}
                
                <div className="flex gap-2 pt-4">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => { setParsedData(null); setTranscript(''); }}
                    className="flex-1 rounded-xl"
                  >
                    เริ่มใหม่
                  </Button>
                  <Button
                    onClick={handleSave}
                    className="flex-1 rounded-full bg-[#222326] hover:bg-[#111214] dark:bg-[#FACC15] dark:hover:bg-[#EAB308] text-white dark:text-[#18181A] font-bold shadow-md shadow-black/15"
                  >
                    บันทึกดีล
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
}
