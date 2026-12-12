import { describe, it, expect } from 'vitest';
import { runInBatches } from './runInBatches';

describe('runInBatches', () => {
  it('never runs more than `size` workers at once and reports progress', async () => {
    let running = 0;
    let peak = 0;
    const progress = [];
    const items = Array.from({ length: 10 }, (_, i) => i);
    const { succeeded, failed } = await runInBatches(
      items,
      async () => {
        running += 1;
        peak = Math.max(peak, running);
        await new Promise((r) => setTimeout(r, 1));
        running -= 1;
      },
      { size: 3, onProgress: (done, total) => progress.push(`${done}/${total}`) },
    );
    expect(peak).toBeLessThanOrEqual(3);
    expect(succeeded).toHaveLength(10);
    expect(failed).toHaveLength(0);
    expect(progress).toEqual(['3/10', '6/10', '9/10', '10/10']);
  });

  it('collects failures without stopping the rest', async () => {
    const { succeeded, failed } = await runInBatches([1, 2, 3], async (n) => {
      if (n === 2) throw new Error('boom');
    });
    expect(succeeded).toEqual([1, 3]);
    expect(failed.map((f) => f.item)).toEqual([2]);
  });
});
