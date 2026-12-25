/* global process */
import { GoogleGenAI } from '@google/genai';
import { authorize, limiter } from './_lib/request.js';

const MODEL = 'gemini-2.5-flash';
const MAX_PROMPT = 60_000;
const isLimited = limiter(15);

/** Passes a prompt to Gemini. The key stays on the server, and people who switched AI off are never sent. */
export default async function handler(req, res) {
  const account = await authorize(req, res, isLimited);
  if (!account) return undefined;
  if (account.settings.disable_ai) return res.status(403).json({ error: 'AI_DISABLED' });

  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'AI_DISABLED' });

  const { prompt, schema } = req.body || {};
  if (typeof prompt !== 'string' || !prompt.trim()) return res.status(400).json({ error: 'ไม่มีข้อความให้ AI' });
  if (prompt.length > MAX_PROMPT) return res.status(413).json({ error: 'ข้อความยาวเกินไป' });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: schema ? { responseMimeType: 'application/json', responseSchema: schema } : undefined,
    });
    return res.status(200).json({ text: response.text });
  } catch (error) {
    console.error('[gemini] failed:', error.message);
    return res.status(502).json({ error: 'AI ตอบไม่ได้ในตอนนี้ ลองใหม่อีกครั้ง' });
  }
}
