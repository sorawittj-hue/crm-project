/**
 * Run an async worker over many items a few at a time, so a bulk action on
 * hundreds of deals does not fire hundreds of requests at once.
 * Never throws: failures are collected and returned.
 *
 * @template T
 * @param {T[]} items
 * @param {(item: T) => Promise<unknown>} worker
 * @param {{ size?: number, onProgress?: (done: number, total: number) => void }} [options]
 * @returns {Promise<{ succeeded: T[], failed: { item: T, error: unknown }[] }>}
 */
export async function runInBatches(items, worker, { size = 8, onProgress } = {}) {
  const succeeded = [];
  const failed = [];
  const total = items.length;
  for (let i = 0; i < total; i += size) {
    const chunk = items.slice(i, i + size);
    const results = await Promise.allSettled(chunk.map((item) => worker(item)));
    results.forEach((result, idx) => {
      if (result.status === 'fulfilled') succeeded.push(chunk[idx]);
      else failed.push({ item: chunk[idx], error: result.reason });
    });
    onProgress?.(Math.min(i + size, total), total);
  }
  return { succeeded, failed };
}
