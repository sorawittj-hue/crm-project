import { supabase } from '../utils/supabase';

// The server reads the saved tokens itself, so they never leave the account
async function send(body) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null; // Trial mode has no connected services
  const response = await fetch('/api/integrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(body),
  });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(answer.error || 'ส่งข้อความไม่สำเร็จ ลองใหม่อีกครั้ง');
  return answer;
}

/** Tells the connected services about a deal ('DEAL_WON' or 'DEAL_CREATED'). Never interrupts the work in the app. */
export async function dispatchNotification(eventType, data) {
  try {
    const answer = await send({ eventType, data });
    if (answer && !answer.success) console.error('Some services did not get the message:', answer.results);
  } catch (error) {
    console.error('Could not notify the connected services:', error.message);
  }
}

/** Sends a test message to one service. Throws with the reason when it does not arrive. */
export async function testChannel(channel) {
  const answer = await send({ eventType: 'TEST', channel });
  const result = answer?.results?.[channel];
  if (!result?.ok) throw new Error(result?.error || 'ส่งข้อความไม่สำเร็จ');
}

export async function fetchDigestPreview() {
  const { data, error } = await supabase.rpc('my_digest');
  if (error) throw new Error('สร้างตัวอย่างไม่ได้ ลองใหม่อีกครั้ง');
  return data;
}

/** When the last morning summary went out: { sent_at, failed } or null. */
export async function fetchDigestStatus() {
  const { data, error } = await supabase.rpc('my_digest_status');
  if (error) throw new Error('อ่านสถานะไม่ได้');
  return data;
}
