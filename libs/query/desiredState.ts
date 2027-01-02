interface QueueEntry<T> {
  desired: T;
  sending: boolean;
  waiters: Array<{ resolve: () => void; reject: (error: unknown) => void }>;
}

export class DesiredStateQueue<T> {
  private readonly entries = new Map<string, QueueEntry<T>>();

  async run(resource: string, desired: T, send: (intent: T) => Promise<unknown>): Promise<void> {
    let entry = this.entries.get(resource);
    if (entry === undefined) {
      entry = { desired, sending: false, waiters: [] };
      this.entries.set(resource, entry);
    }
    entry.desired = desired;
    const current = entry;
    if (current.sending) {
      return new Promise<void>((resolve, reject) => {
        current.waiters.push({ resolve, reject });
      });
    }
    current.sending = true;
    try {
      for (;;) {
        const target = current.desired;
        try {
          await send(target);
        } catch (error) {
          const waiters = current.waiters.splice(0);
          waiters.forEach(waiter => waiter.reject(error));
          throw error;
        }
        if (current.desired === target) {
          current.waiters.splice(0).forEach(waiter => waiter.resolve());
          return;
        }
      }
    } finally {
      current.sending = false;
    }
  }

  reset() {
    this.entries.clear();
  }
}