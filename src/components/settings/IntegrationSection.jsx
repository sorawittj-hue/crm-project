import { useEffect, useRef, useState } from 'react';
import { Loader2, MessageCircle, Send, Webhook } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useSettings, useUpdateSettings } from '../../hooks/useSettings';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';
import Field from '../ui/Field';
import { useToast } from '../ui/Toast';
import { testChannel } from '../../services/integrationService';
import { DigestSection } from './DigestSection';
import { Section, Switch } from './parts';

const CHANNELS = [
  {
    id: 'line_oa', name: 'LINE Official Account', icon: MessageCircle, color: '#06C755', required: 'channel_token',
    fields: [['channel_token', 'Channel Access Token', 'password'], ['user_id', 'User ID หรือ Group ID ปลายทาง', 'text']],
    steps: ['เข้า developers.line.biz เปิด Messaging API ของบัญชี LINE OA', 'ในแท็บ Messaging API กดออก Channel access token (long-lived)', 'ในแท็บ Basic settings คัดลอก Your user ID', 'เพิ่มบัญชี LINE OA นี้เป็นเพื่อน'],
  },
  {
    id: 'telegram', name: 'Telegram', icon: Send, color: '#229ED9', required: 'bot_token',
    fields: [['bot_token', 'Bot Token', 'password'], ['chat_id', 'Chat ID', 'text']],
    steps: ['ใน Telegram คุยกับ @BotFather แล้วพิมพ์ /newbot เพื่อรับ Bot Token', 'เปิดบอทที่สร้างแล้วกด Start', 'คุยกับ @userinfobot เพื่อดู Chat ID ของคุณ'],
  },
  {
    id: 'webhook', name: 'Webhook (Zapier, Make)', icon: Webhook, color: 'rgb(var(--c-action))', required: 'webhook_url',
    fields: [['webhook_url', 'Webhook URL', 'url'], ['secret_key', 'Secret Key (ไม่บังคับ)', 'password']],
    steps: ['สร้าง Webhook trigger ใน Zapier หรือ Make แล้ววาง URL ที่ได้', 'ถ้าใส่ Secret Key ระบบจะแนบไปใน header ชื่อ X-Nova-Signature'],
  },
];
const LEGACY_KEY = 'nova_integrations';

export function IntegrationSection() {
  const { data: settings, isLoading } = useSettings();
  const update = useUpdateSettings();
  const { guard } = useAccessGuard();
  const { success, error } = useToast();
  const [testing, setTesting] = useState(null);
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
  const test = async ({ id, name }) => {
    setTesting(id);
    try {
      await testChannel(id);
      success(`ส่งข้อความทดสอบไปที่ ${name} แล้ว`);
    } catch (err) {
      error(`${name}: ${err.message}`, 8000);
    } finally {
      setTesting(null);
    }
  };
  const toggle = (channel, on) => {
    if (on && !saved[channel.id]?.[channel.required]) edit(channel);
    else guard(() => store(channel.id, { enabled: on }));
  };

  return (
    <div className="space-y-4">
    <Section title="การเชื่อมต่อ" note="แจ้งเมื่อมีดีลใหม่ ปิดดีลได้ และสรุปทุกเช้า ไปที่ช่องทางเหล่านี้">
      {isLoading ? (
        <Loader2 className="mx-auto my-6 animate-spin text-ink-3" size={20} />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {CHANNELS.map((channel) => {
            const { id, name, icon: Icon, color, required } = channel;
            const ready = Boolean(saved[id]?.[required]);
            const on = ready && Boolean(saved[id]?.enabled);
            return (
              <li key={id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white" style={{ backgroundColor: color }}><Icon size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{name}</p>
                  <p className="text-[13px] text-ink-3">{on ? 'เปิดอยู่' : ready ? 'ตั้งค่าแล้ว ยังไม่ได้เปิด' : 'ยังไม่ได้ตั้งค่า'}</p>
                </div>
                <Switch className="sm:order-2" label={`เปิดใช้ ${name}`} checked={on} onChange={(next) => toggle(channel, next)} />
                <div className="flex gap-2 max-sm:basis-full max-sm:pl-12 sm:order-1">
                  {ready && <Button variant="ghost" size="sm" className="max-sm:order-1" disabled={testing !== null} onClick={() => test(channel)}>{testing === id && <Loader2 size={15} className="animate-spin" />} ทดสอบ</Button>}
                  <Button variant="outline" size="sm" onClick={() => edit(channel)}>ตั้งค่า</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)} className="max-w-md">
        <DialogContent className="p-5 md:p-6">
          <DialogTitle>{editing?.channel.name}</DialogTitle>
          <DialogDescription className="mt-1">บันทึกแล้วระบบจะส่งข้อความทดสอบให้ทันที</DialogDescription>
          {editing && (
            <form
              className="mt-5 space-y-4"
              onSubmit={(e) => { e.preventDefault(); store(editing.channel.id, { ...editing.form, enabled: true }, () => { setEditing(null); test(editing.channel); }); }}
            >
              <ol className="list-decimal space-y-1 rounded-xl bg-sunken py-3 pl-8 pr-4 text-[13px] text-ink-2">
                {editing.channel.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
              {editing.channel.fields.map(([key, label, type]) => (
                <Field
                  key={key} label={label} type={type} autoComplete="off" required={!label.includes('ไม่บังคับ')}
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
    <DigestSection />
    </div>
  );
}
