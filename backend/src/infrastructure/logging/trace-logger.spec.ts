import { runWithRequestId } from './request-context';
import { TraceLogger } from './trace-logger';

describe('TraceLogger', () => {
  const write = jest.spyOn(process.stdout, 'write');
  const logger = new TraceLogger();

  const lastLine = (): Record<string, unknown> =>
    JSON.parse(String(write.mock.calls.at(-1)?.[0])) as Record<string, unknown>;

  beforeEach(() => write.mockReset().mockReturnValue(true));
  afterAll(() => write.mockRestore());

  it('writes one JSON line tagged with the current request id', () => {
    runWithRequestId('req-001', () =>
      logger.log({ event: 'http_request', statusCode: 200 }, 'HTTP'),
    );

    expect(lastLine()).toEqual(
      expect.objectContaining({
        level: 'log',
        context: 'HTTP',
        requestId: 'req-001',
        message: { event: 'http_request', statusCode: 200 },
      }),
    );
  });

  it('leaves out the request id outside a request', () => {
    logger.log('started', 'Bootstrap');

    expect(lastLine()).not.toHaveProperty('requestId');
  });
});
