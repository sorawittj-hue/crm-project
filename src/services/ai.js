import { supabase } from '../utils/supabase';

/**
 * Simple rate limiter to prevent excessive API calls.
 * Allows maxCalls within windowMs milliseconds.
 */
const rateLimiter = {
  calls: [],
  maxCalls: 10,
  windowMs: 60_000, // 1 minute

  canCall() {
    const now = Date.now();
    this.calls = this.calls.filter((t) => now - t < this.windowMs);
    if (this.calls.length >= this.maxCalls) return false;
    this.calls.push(now);
    return true;
  },
};

/**
 * Asks Gemini through the app's own server, which holds the key and respects the AI switch.
 * Returns the parsed JSON or { text }, { disabled: true } when AI is off, or null when it did not answer.
 */
export async function callGeminiAPI(prompt, schema = null) {
  if (!rateLimiter.canCall()) {
    console.warn('AI rate limit reached');
    return null;
  }
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const response = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(session && { Authorization: `Bearer ${session.access_token}` }) },
      body: JSON.stringify({ prompt, schema }),
    });
    const { text, error } = await response.json();
    if (error === 'AI_DISABLED') return { disabled: true, text: null };
    if (!response.ok) throw new Error(error);
    if (!text) return null;
    try {
      return JSON.parse(text.replace(/```json|```/g, '').trim());
    } catch {
      return { text };
    }
  } catch (error) {
    console.error('AI request failed:', error.message);
    return null;
  }
}

/** The words in an AI reply, whichever shape callGeminiAPI returned. Empty when there are none. */
export function aiText(result) {
  if (typeof result === 'string') return result.trim();
  return typeof result?.text === 'string' ? result.text.trim() : '';
}

/**
 * Extract deal information from transcribed voice text.
 */
export async function parseVoiceDealText(transcript) {
  const schema = {
    type: 'OBJECT',
    properties: {
      company: { type: 'STRING', description: 'ชื่อบริษัทหรือชื่อลูกค้า' },
      title: { type: 'STRING', description: 'หัวข้อดีล หรือสินค้าที่ขาย หากไม่มีให้ตั้งให้' },
      value: { type: 'NUMBER', description: 'มูลค่าดีลตัวเลขล้วน (ถ้ามี)' },
      contact: { type: 'STRING', description: 'ชื่อบุคคลผู้ติดต่อ' },
      stage: { type: 'STRING', description: 'สถานะ: lead, contact, proposal, negotiation' },
      expected_close_date: { type: 'STRING', description: 'วันที่คาดว่าจะปิดดีล YYYY-MM-DD' }
    },
    required: ['company', 'title']
  };

  const prompt = `ผู้ใช้บันทึกเสียงข้อมูลดีลการขายดังนี้:\n\n"${transcript}"\n\nจงดึงข้อมูลที่เกี่ยวข้องออกมา หากข้อมูลส่วนใดไม่ถูกกล่าวถึง ให้เป็น null หรือค่าว่างเปล่า (ห้ามแต่งข้อมูลเองยกเว้น title ที่อาจสรุปสั้นๆ จาก context)`;
  
  return await callGeminiAPI(prompt, schema);
}
