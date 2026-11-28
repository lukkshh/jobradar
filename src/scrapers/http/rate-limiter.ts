interface Waiter {
  resolve: () => void;
  reject: (error: Error) => void;
  signal?: AbortSignal;
  onAbort?: () => void;
}
export class RateLimiter {
  private active = 0;
  private nextStart = 0;
  private readonly queue: Waiter[] = [];
  private timer?: ReturnType<typeof setTimeout>;
  constructor(
    private readonly delayMs: number,
    private readonly concurrency: number,
  ) {}

  private drain(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
    if (!this.queue.length || this.active >= this.concurrency) return;
    const wait = Math.max(0, this.nextStart - Date.now());
    if (wait) {
      this.timer = setTimeout(() => this.drain(), wait);
      return;
    }
    const waiter = this.queue.shift()!;
    waiter.signal?.removeEventListener('abort', waiter.onAbort!);
    this.active++;
    this.nextStart = Date.now() + this.delayMs;
    waiter.resolve();
    if (this.active < this.concurrency) this.drain();
  }

  async run<T>(work: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) throw new Error('Cancelled.');
    await new Promise<void>((resolve, reject) => {
      const waiter: Waiter = { resolve, reject, signal };
      waiter.onAbort = () => {
        const index = this.queue.indexOf(waiter);
        if (index >= 0) this.queue.splice(index, 1);
        reject(new Error('Cancelled.'));
        this.drain();
      };
      signal?.addEventListener('abort', waiter.onAbort, { once: true });
      this.queue.push(waiter);
      this.drain();
    });
    try {
      if (signal?.aborted) throw new Error('Cancelled.');
      return await work();
    } finally {
      this.active--;
      this.drain();
    }
  }
}
