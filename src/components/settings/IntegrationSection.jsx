import { useEffect, useRef, useState } from 'react';
import { Loader2, MessageCircle, Send, Webhook } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useSettings, useUpdateSettings } from '../../hooks/useSettings';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';
import Field from '../ui/Field';
import { Section, Switch } from './parts';

const CHANNELS = [
  {
    id: 'line_oa', name: 'LINE Official Account', icon: MessageCircle, color: '#06C755', required: 'channel_token',
    fields: [['channel_token', 'Channel Access Token', 'password'], ['user_id', 'User ID หรือ Group ID ปลายทาง', 'text']],
  },
  {
    id: 'telegram', name: 'Telegram', icon: Send, color: '#229ED9', required: 'bot_token',
    fields: [['bot_token', 'Bot Token', 'password'], ['chat_id', 'Chat ID', 'text']],
  },
  {
    id: 'webhook', name: 'Webhook (Zapier, Make)', icon: Webhook, color: 'rgb(var(--c-brand))', required: 'webhook_url',
    fields: [['webhook_url', 'Webhook URL', 'url'], ['secret_key', 'Secret Key (ไม่บังคับ)', 'password']],
  },
];
const LEGACY_KEY = 'nova_integrations';

export function IntegrationSection() {
  const { data: settings, isLoading } = useSettings();
  const update = useUpdateSettings();
  const { guard } = useAccessGuard();
  const [editing, setEditing] = useState(null); // { channel, form }
  const saved = settings?.integrations || {};

  // Older versions kept these in the browser: move them to the account once
  const moved = useRef(false);
  useEffect(() => {
    if (!settings || moved.current) return;
    moved.current = true;
    if (Object.keys(settings.integrations || {}).length) return;
    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null');
      if (legacy) update.mutate({ integrations: legacy }, { onSuccess: () => localStorage.removeItem(LEGACY_KEY) });
    } catch {
      // Nothing usable stored
    }
  }, [settings, update]);

  const store = (id, values, done) => update.mutate({ integrations: { ...saved, [id]: { ...saved[id], ...values } } }, { onSuccess: done });
  const edit = (channel) => guard(() => setEditing({ channel, form: { ...saved[channel.id] } }));
  const toggle = (channel, on) => {
    if (on && !saved[channel.id]?.[channel.required]) edit(channel);
    else guard(() => store(channel.id, { enabled: on }));
  };

  return (
    <Section title="การเชื่อมต่อ" note="ส่งสรุปประจำวันและการแจ้งเตือนสำคัญออกไปที่ช่องทางเหล่านี้">
      {isLoading ? (
        <Loader2 className="mx-auto my-6 animate-spin text-ink-3" size={20} />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {CHANNELS.map((channel) => {
            const { id, name, icon: Icon, color, required } = channel;
            const ready = Boolean(saved[id]?.[required]);
            const on = ready && Boolean(saved[id]?.enabled);
            return (
              <li key={id} className="flex items-center gap-3 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white" style={{ backgroundColor: color }}><Icon size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{name}</p>
                  <p className="text-[13px] text-ink-3">{on ? 'เปิดอยู่' : ready ? 'ตั้งค่าแล้ว ยังไม่ได้เปิด' : 'ยังไม่ได้ตั้งค่า'}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => edit(channel)}>ตั้งค่า</Button>
                <Switch label={`เปิดใช้ ${name}`} checked={on} onChange={(next) => toggle(channel, next)} />
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)} className="max-w-md">
        <DialogContent className="p-5 md:p-6">
          <DialogTitle>{editing?.channel.name}</DialogTitle>
          <DialogDescription className="mt-1">บันทึกแล้วจะเปิดใช้ทันที</DialogDescription>
          {editing && (
            <form
              className="mt-5 space-y-4"
              onSubmit={(e) => { e.preventDefault(); store(editing.channel.id, { ...editing.form, enabled: true }, () => setEditing(null)); }}
            >
              {editing.channel.fields.map(([key, label, type]) => (
                <Field
                  key={key} label={label} type={type} autoComplete="off" required={key === editing.channel.required}
                  value={editing.form[key] || ''}
                  onChange={(e) => setEditing((s) => ({ ...s, form: { ...s.form, [key]: e.target.value } }))}
                />
              ))}
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditing(null)}>ยกเลิก</Button>
                <Button type="submit" disabled={update.isPending}>{update.isPending && <Loader2 size={15} className="animate-spin" />} บันทึกและเปิดใช้</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Section>
  );
}
