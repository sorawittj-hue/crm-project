import { beforeEach, describe, expect, it, vi } from 'vitest';

/** A history with entries, enough to follow what the back button would do. */
function fakeWindow() {
  let stack = [{ page: 'a' }];
  let at = 0;
  let onPop = null;
  const go = (n) => {
    at = Math.max(0, at + n);
    onPop?.();
  };
  return {
    setTimeout: (fn) => { queueMicrotask(fn); return 1; },
    addEventListener: (_, fn) => { onPop = fn; },
    history: {
      get state() { return stack[at]; },
      pushState: (state) => { stack = [...stack.slice(0, at + 1), state]; at += 1; },
      go,
      back: () => go(-1),
    },
    get where() { return { page: stack[at].page, layer: stack[at].layer || 0, at, size: stack.length }; },
  };
}
const tick = () => new Promise((r) => { setTimeout(r, 5); });

describe('back button', () => {
  let openLayer;
  beforeEach(async () => {
    vi.resetModules();
    vi.stubGlobal('window', fakeWindow());
    ({ openLayer } = await import('./backButton'));
  });

  it('closes the dialog and stays on the page', async () => {
    let off;
    const close = vi.fn(() => off());
    off = openLayer(close);
    await tick();
    expect(window.where.layer).toBe(1);
    window.history.back();
    await tick();
    expect(close).toHaveBeenCalledTimes(1);
    expect(window.where).toMatchObject({ page: 'a', layer: 0, at: 0 });
  });

  it('takes its entry away when the dialog is closed another way', async () => {
    const close = vi.fn();
    const off = openLayer(close);
    await tick();
    off();
    await tick();
    expect(close).not.toHaveBeenCalled();
    expect(window.where.at).toBe(0);
  });

  it('keeps one entry when one dialog makes way for another', async () => {
    const off = openLayer(() => {});
    await tick();
    off();
    const second = vi.fn();
    openLayer(second);
    await tick();
    expect(window.where).toMatchObject({ layer: 1, at: 1 });
    expect(second).not.toHaveBeenCalled();
  });

  it('closes only the top one of two', async () => {
    const first = vi.fn();
    openLayer(first);
    let off;
    const second = vi.fn(() => off());
    off = openLayer(second);
    await tick();
    expect(window.where.layer).toBe(2);
    window.history.back();
    await tick();
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    expect(window.where.layer).toBe(1);
  });

  it('asks again on the next back when the dialog stayed open', async () => {
    const close = vi.fn(); // Shows "discard?" and stays
    openLayer(close);
    await tick();
    window.history.back();
    await tick();
    expect(window.where.layer).toBe(1);
    window.history.back();
    await tick();
    expect(close).toHaveBeenCalledTimes(2);
  });

  it('leaves the new page alone after a link in a dialog', async () => {
    const off = openLayer(() => {});
    await tick();
    window.history.pushState({ page: 'b' });
    off();
    await tick();
    expect(window.where).toMatchObject({ page: 'b', at: 2 });
    // Going back skips the entry the dialog left behind
    window.history.back();
    await tick();
    expect(window.where).toMatchObject({ page: 'a', layer: 0, at: 0 });
  });
});
