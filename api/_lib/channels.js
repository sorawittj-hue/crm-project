import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const TIMEOUT = 8000;
const baht = (value) => `฿${Math.round(Number(value) || 0).toLocaleString('en-US')}`;
const short = (text, max = 120) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** The message for an event, or null when the event is unknown. */
export function eventMessage(eventType, data = {}) {
  const deal = [short(data.customerName) || 'ไม่ระบุลูกค้า', data.title && data.title !== data.customerName && short(data.title)].filter(Boolean).join(' · ');
  const by = data.seller ? `\nโดย ${short(data.seller, 60)}` : '';
  if (eventType === 'DEAL_WON') return `🎉 ปิดดีลได้แล้ว\n${deal}\nมูลค่า ${baht(data.value)}${by}`;
  if (eventType === 'DEAL_CREATED') return `🆕 ดีลใหม่\n${deal}\nมูลค่า ${baht(data.value)}${by}`;
  if (eventType === 'TEST') return 'ทดสอบจาก Nova CRM: เชื่อมต่อได้แล้ว';
  return null;
}

const privateV4 = (ip) => {
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
};
export function isPrivateAddress(ip) {
  if (isIP(ip) === 4) return privateV4(ip);
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (mapped) return privateV4(mapped);
  // Public IPv6 starts with 2 or 3; everything else is local, private or reserved
  return !/^[23]/.test(ip);
}

/** A webhook must be a public https address, so it cannot reach inside the server's own network. */
export async function checkWebhookUrl(raw, resolve = lookup) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Webhook URL ไม่ถูกต้อง');
  }
  if (url.protocol !== 'https:' || url.username || url.port || isIP(url.hostname.replace(/^\[|\]$/g, ''))) throw new Error('Webhook URL ต้องขึ้นต้นด้วย https:// และเป็นชื่อเว็บไซต์');
  const addresses = await resolve(url.hostname, { all: true }).catch(() => []);
  if (!addresses.length) throw new Error('หาเว็บไซต์ของ Webhook ไม่เจอ');
  if (addresses.some(({ address }) => isPrivateAddress(address))) throw new Error('Webhook URL ต้องเป็นเว็บไซต์สาธารณะ');
  return url.href;
}

async function post(url, headers, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (response.ok) return;
  const text = await response.text().catch(() => '');
  const error = new Error(`HTTP ${response.status}`);
  error.status = response.status;
  error.detail = text.slice(0, 300);
  throw error;
}

export const CHANNELS = {
  line_oa: {
    ready: (s) => s.channel_token && s.user_id,
    missing: 'ใส่ Channel Access Token และ User ID ให้ครบ',
    send: (s, message) => post('https://api.line.me/v2/bot/message/push', { Authorization: `Bearer ${s.channel_token.trim()}` }, { to: s.user_id.trim(), messages: [{ type: 'text', text: message }] }),
    explain: { 400: 'User ID หรือ Group ID ไม่ถูกต้อง หรือยังไม่ได้เพิ่มบัญชี LINE เป็นเพื่อน', 401: 'Channel Access Token ไม่ถูกต้องหรือหมดอายุ', 429: 'ส่งข้อความครบโควตาของ LINE แล้ว' },
  },
  telegram: {
    ready: (s) => /^\d+:[\w-]+$/.test(s.bot_token?.trim() || '') && s.chat_id,
    missing: 'ใส่ Bot Token และ Chat ID ให้ครบ',
    send: (s, message) => post(`https://api.telegram.org/bot${s.bot_token.trim()}/sendMessage`, {}, { chat_id: s.chat_id.trim(), text: message, disable_web_page_preview: true }),
    explain: { 400: 'Chat ID ไม่ถูกต้อง หรือยังไม่ได้กด Start คุยกับบอท', 401: 'Bot Token ไม่ถูกต้อง', 403: 'บอทถูกบล็อก หรือยังไม่ได้อยู่ในกลุ่ม', 404: 'Bot Token ไม่ถูกต้อง' },
  },
  webhook: {
    ready: (s) => s.webhook_url,
    missing: 'ใส่ Webhook URL ก่อน',
    send: async (s, message, event) => post(await checkWebhookUrl(s.webhook_url), s.secret_key ? { 'X-Nova-Signature': s.secret_key } : {}, { ...event, text: message }),
    explain: {},
  },
};

/** Sends to one channel. Temporary failures are tried once more. Returns { ok, error }. */
export async function deliver(id, settings, message, event, wait = 1500) {
  const channel = CHANNELS[id];
  if (!channel.ready(settings)) return { ok: false, error: channel.missing };
  for (let attempt = 1; ; attempt += 1) {
    try {
      await channel.send(settings, message, event);
      return { ok: true };
    } catch (error) {
      const temporary = error.status >= 500 || error.name === 'TimeoutError' || error.name === 'TypeError';
      if (temporary && attempt < 2) {
        await new Promise((resolve) => { setTimeout(resolve, wait); });
        continue;
      }
      // The address of a bot holds its token, so only the status goes to the log
      console.error(`[integrations] ${id} failed:`, error.status || error.name);
      return { ok: false, error: channel.explain[error.status] || (error.status ? `ปลายทางตอบกลับว่าผิดพลาด (${error.status})` : error.name === 'Error' ? error.message : 'ติดต่อปลายทางไม่ได้') };
    }
  }
}
