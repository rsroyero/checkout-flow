import { delay } from './services';

describe('delay', () => {
  it('resolves after the given milliseconds', async () => {
    jest.useFakeTimers();
    const resolved = jest.fn();

    const waiting = delay(2000).then(resolved);
    jest.advanceTimersByTime(1999);
    await Promise.resolve();
    expect(resolved).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    await waiting;
    expect(resolved).toHaveBeenCalled();
    jest.useRealTimers();
  });
});
