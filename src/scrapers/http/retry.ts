export function retryDelay(
  attempt: number,
  retryAfter: string | null,
  now = Date.now(),
): number {
  if (retryAfter) {
    const seconds = Number(retryAfter);
    const date = Date.parse(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0)
      return Math.min(seconds * 1000, 60000);
    if (Number.isFinite(date)) return Math.min(Math.max(0, date - now), 60000);
  }
  const base = Math.min(1000 * 2 ** (attempt - 1), 30000);
  return Math.min(
    base + Math.floor(Math.random() * Math.min(base * 0.2, 500)),
    30000,
  );
}
export function waitFor(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(new Error('Cancelled.'));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    const abort = () => {
      clearTimeout(timer);
      reject(new Error('Cancelled.'));
    };
    signal?.addEventListener('abort', abort, { once: true });
  });
}
