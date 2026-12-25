import { describe, expect, it, vi } from 'vitest';
import { checkWebhookUrl, deliver, eventMessage, isPrivateAddress } from '../../api/_lib/channels.js';
import { limiter, mayUse } from '../../api/_lib/request.js';

const publicSite = async () => [{ address: '93.184.216.34' }];

describe('messages to connected services', () => {
  it('names the deal, the amount and who did it', () => {
    expect(eventMessage('DEAL_WON', { customerName: 'ABC', title: 'Server', value: 1500000, seller: 'เอ' })).toBe('🎉 ปิดดีลได้แล้ว\nABC · Server\nมูลค่า ฿1,500,000\nโดย เอ');
    expect(eventMessage('SOMETHING_ELSE')).toBeNull();
  });

  it('refuses webhook addresses inside a private network', async () => {
    expect(['10.1.2.3', '127.0.0.1', '169.254.169.254', '192.168.1.1', '::1', 'fd00::1', '::ffff:10.0.0.1'].every(isPrivateAddress)).toBe(true);
    expect(isPrivateAddress('93.184.216.34')).toBe(false);
    await expect(checkWebhookUrl('https://hooks.example.com/a', publicSite)).resolves.toBe('https://hooks.example.com/a');
    await expect(checkWebhookUrl('http://hooks.example.com', publicSite)).rejects.toThrow('https');
    await expect(checkWebhookUrl('https://127.0.0.1/', publicSite)).rejects.toThrow();
    await expect(checkWebhookUrl('https://inside.example.com', async () => [{ address: '10.0.0.5' }])).rejects.toThrow('สาธารณะ');
  });

  it('retries a temporary failure once and explains a wrong token', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const answer = (status) => new Response('', { status });
    const settings = { channel_token: 'x', user_id: 'U1' };
    const fetchMock = vi.fn().mockResolvedValueOnce(answer(503)).mockResolvedValueOnce(answer(200)).mockResolvedValueOnce(answer(401));
    vi.stubGlobal('fetch', fetchMock);
    expect(await deliver('line_oa', settings, 'hi', {}, 0)).toEqual({ ok: true });
    expect(await deliver('line_oa', settings, 'hi', {}, 0)).toMatchObject({ ok: false, error: expect.stringContaining('Token') });
    expect(await deliver('telegram', {}, 'hi', {}, 0)).toMatchObject({ ok: false });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    vi.unstubAllGlobals();
    quiet.mockRestore();
  });
});

describe('who may call the server', () => {
  const now = new Date('2026-12-26T00:00:00Z');
  it('follows the plan', () => {
    expect(mayUse({ plan_type: 'pro' }, now)).toBe(true);
    expect(mayUse({ role: 'admin', plan_type: 'suspended' }, now)).toBe(false);
    expect(mayUse({ plan_type: 'trial', trial_ends_at: '2026-12-25T00:00:00Z' }, now)).toBe(false);
    expect(mayUse({ plan_type: 'trial', created_at: '2026-12-25T00:00:00Z' }, now)).toBe(true);
    expect(mayUse(null, now)).toBe(false);
  });
  it('slows down one person without touching the others', () => {
    const limited = limiter(2);
    expect([limited('a', 0), limited('a', 1), limited('a', 2), limited('b', 2), limited('a', 61_000)]).toEqual([false, false, true, false, false]);
  });
});
