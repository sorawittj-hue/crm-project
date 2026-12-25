import { describe, expect, it } from 'vitest';
import { applyRowChange } from './liveRows';

const rows = [{ id: 'a', title: 'A', updated_at: '1' }, { id: 'b', title: 'B', updated_at: '1' }];

describe('applyRowChange', () => {
  it('adds a row created on another device, once', () => {
    const added = applyRowChange(rows, { eventType: 'INSERT', new: { id: 'c', updated_at: '1' } });
    expect(added.map((r) => r.id)).toEqual(['c', 'a', 'b']);
    expect(applyRowChange(added, { eventType: 'INSERT', new: { id: 'c', updated_at: '1' } })).toBe(added);
  });

  it('merges an edit and ignores the echo of our own save', () => {
    const edited = applyRowChange(rows, { eventType: 'UPDATE', new: { id: 'a', title: 'A2', updated_at: '2' } });
    expect(edited[0].title).toBe('A2');
    expect(applyRowChange(edited, { eventType: 'UPDATE', new: { id: 'a', title: 'A2', updated_at: '2' } })).toBe(edited);
  });

  it('drops a row that was moved to the trash or deleted', () => {
    expect(applyRowChange(rows, { eventType: 'UPDATE', new: { id: 'a', deleted_at: 'now' } })).toHaveLength(1);
    expect(applyRowChange(rows, { eventType: 'DELETE', new: {}, old: { id: 'b' } })).toHaveLength(1);
    expect(applyRowChange(rows, { eventType: 'DELETE', new: {}, old: { id: 'zzz' } })).toBe(rows);
  });

  it('brings back a row restored on another device', () => {
    expect(applyRowChange([], { eventType: 'UPDATE', new: { id: 'a', deleted_at: null } })).toHaveLength(1);
  });
});
