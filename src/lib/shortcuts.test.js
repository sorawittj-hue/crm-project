import { describe, expect, it } from 'vitest';
import { matchShortcut } from './shortcuts';

const press = (over) => ({ code: 'KeyC', target: { tagName: 'BODY' }, ...over });

describe('matchShortcut', () => {
  it('opens create on C, in any keyboard layout', () => {
    expect(matchShortcut(press({ key: 'แ' }))).toBe('create');
  });
  it('leaves copy alone', () => {
    expect(matchShortcut(press({ ctrlKey: true }))).toBeNull();
    expect(matchShortcut(press({ metaKey: true }))).toBeNull();
  });
  it('does not fire while typing', () => {
    expect(matchShortcut(press({ target: { tagName: 'INPUT' } }))).toBeNull();
    expect(matchShortcut(press({ target: { tagName: 'DIV', isContentEditable: true } }))).toBeNull();
  });
  it('opens search on Ctrl+K even while typing', () => {
    expect(matchShortcut(press({ code: 'KeyK', ctrlKey: true, target: { tagName: 'INPUT' } }))).toBe('search');
  });
});
