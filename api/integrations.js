import { CHANNELS, deliver, eventMessage } from './_lib/channels.js';
import { authorize, limiter } from './_lib/request.js';

const isLimited = limiter(30);

/** Sends a deal event, or a test message, to the services the person connected. */
export default async function handler(req, res) {
  const account = await authorize(req, res, isLimited);
  if (!account) return undefined;

  const { eventType, data, channel } = req.body || {};
  const message = eventMessage(eventType, data);
  if (!message) return res.status(400).json({ error: 'ไม่รู้จักเหตุการณ์นี้' });

  const saved = account.settings.integrations || {};
  const targets = eventType === 'TEST' ? [channel].filter((id) => Object.hasOwn(CHANNELS, id)) : Object.keys(CHANNELS).filter((id) => saved[id]?.enabled);
  const results = await Promise.all(targets.map(async (id) => [id, await deliver(id, saved[id] || {}, message, { event: eventType, data: data || {} })]));
  return res.status(200).json({ success: results.every(([, r]) => r.ok), results: Object.fromEntries(results) });
}
