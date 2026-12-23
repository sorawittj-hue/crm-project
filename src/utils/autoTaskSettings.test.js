import { describe, it, expect } from 'vitest';
import {
  buildAutoTaskForStage,
  loadAutoTaskSettings,
  saveAutoTaskSettings,
  DEFAULT_AUTO_TASK_SETTINGS,
} from './autoTaskSettings';

const memoryStorage = () => {
  const store = {};
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  };
};

describe('auto task settings', () => {
  it('defaults to every rule on', () => {
    expect(loadAutoTaskSettings(memoryStorage())).toEqual(DEFAULT_AUTO_TASK_SETTINGS);
    expect(Object.values(DEFAULT_AUTO_TASK_SETTINGS).every(Boolean)).toBe(true);
  });

  it('round-trips and survives bad JSON', () => {
    const storage = memoryStorage();
    saveAutoTaskSettings({ ...DEFAULT_AUTO_TASK_SETTINGS, won: false }, storage);
    expect(loadAutoTaskSettings(storage).won).toBe(false);
    storage.setItem('crm.autoTaskSettings.v1', '{bad');
    expect(loadAutoTaskSettings(storage)).toEqual(DEFAULT_AUTO_TASK_SETTINGS);
  });

  it('builds the won task one day ahead at 09:00', () => {
    const now = new Date(2026, 11, 12, 15, 30);
    const task = buildAutoTaskForStage('d1', 'won', DEFAULT_AUTO_TASK_SETTINGS, now);
    const at = new Date(task.scheduled_at);
    expect(task).toMatchObject({ deal_id: 'd1', type: 'task' });
    expect(task.title).toContain('ใบแจ้งหนี้');
    expect([at.getDate(), at.getHours()]).toEqual([13, 9]);
  });

  it('returns null when switched off or for stages without a rule', () => {
    expect(buildAutoTaskForStage('d1', 'won', { won: false })).toBeNull();
    expect(buildAutoTaskForStage('d1', 'lead', DEFAULT_AUTO_TASK_SETTINGS)).toBeNull();
  });
});
