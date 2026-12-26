import { DesiredStateQueue } from '@/libs/query/desiredState';

const deferred = <T,>() => {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('DesiredStateQueue', () => {
  it('sends one request at a time and ends on the last intent', async () => {
    const queue = new DesiredStateQueue<boolean>();
    const sent: boolean[] = [];
    const first = deferred<void>();
    const send = jest.fn((intent: boolean) => {
      sent.push(intent);
      return sent.length === 1 ? first.promise : Promise.resolve();
    });
    const run1 = queue.run('list:1', true, send);
    const run2 = queue.run('list:1', false, send);
    const run3 = queue.run('list:1', true, send);
    await Promise.resolve();
    expect(sent).toEqual([true]);
    first.resolve();
    await Promise.all([run1, run2, run3]);
    expect(sent).toEqual([true]);
  });

  it('sends again only when the final intent differs from the confirmed one', async () => {
    const queue = new DesiredStateQueue<boolean>();
    const sent: boolean[] = [];
    const first = deferred<void>();
    const send = jest.fn((intent: boolean) => {
      sent.push(intent);
      return sent.length === 1 ? first.promise : Promise.resolve();
    });
    const run1 = queue.run('list:1', true, send);
    const run2 = queue.run('list:1', false, send);
    first.resolve();
    await Promise.all([run1, run2]);
    expect(sent).toEqual([true, false]);
  });

  it('keeps resources independent', async () => {
    const queue = new DesiredStateQueue<string>();
    const send = jest.fn((intent: string) => Promise.resolve());
    await Promise.all([
      queue.run('list:1', 'a', send),
      queue.run('list:2', 'b', send),
    ]);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledWith('a');
    expect(send).toHaveBeenCalledWith('b');
  });

  it('rejects every waiter when the send fails and stays reusable', async () => {
    const queue = new DesiredStateQueue<boolean>();
    const failure = deferred<void>();
    const send = jest.fn(() => failure.promise);
    const run1 = queue.run('list:1', true, send);
    const run2 = queue.run('list:1', false, send);
    const settled = Promise.allSettled([run1, run2]);
    failure.reject(new Error('boom'));
    const results = await settled;
    expect(results.every(result => result.status === 'rejected')).toBe(true);
    send.mockResolvedValue(undefined);
    await queue.run('list:1', true, send);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('drops queued intents on reset', async () => {
    const queue = new DesiredStateQueue<boolean>();
    const first = deferred<void>();
    const send = jest.fn(() => first.promise);
    const run1 = queue.run('list:1', true, send);
    const run2 = queue.run('list:1', false, send);
    queue.reset();
    first.resolve();
    await Promise.all([run1, run2]);
    const send2 = jest.fn(() => Promise.resolve());
    await queue.run('list:1', true, send2);
    expect(send2).toHaveBeenCalledTimes(1);
  });
});