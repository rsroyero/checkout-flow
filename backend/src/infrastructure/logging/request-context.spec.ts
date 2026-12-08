import { currentRequestId, runWithRequestId } from './request-context';

describe('request context', () => {
  it('exposes the request id while the callback runs', () => {
    const seen = runWithRequestId('req-001', () => currentRequestId());

    expect(seen).toBe('req-001');
  });

  it('keeps the request id across asynchronous steps', async () => {
    const seen = await runWithRequestId('req-002', async () => {
      await Promise.resolve();
      return currentRequestId();
    });

    expect(seen).toBe('req-002');
  });

  it('has no request id outside a request', () => {
    expect(currentRequestId()).toBeUndefined();
  });
});
