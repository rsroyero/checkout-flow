import { Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import {
  currentRequestId,
  runWithRequestId,
} from '../../logging/request-context';
import { requestLogging } from './request-logging.middleware';

type FakeResponse = EventEmitter & {
  statusCode: number;
  setHeader: jest.Mock;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const fakeRequest = { method: 'POST', path: '/transactions' } as Request;

const fakeResponse = (): FakeResponse =>
  Object.assign(new EventEmitter(), { statusCode: 200, setHeader: jest.fn() });

describe('requestLogging', () => {
  const log = jest.spyOn(Logger.prototype, 'log');
  const warn = jest.spyOn(Logger.prototype, 'warn');
  const error = jest.spyOn(Logger.prototype, 'error');

  beforeEach(() => {
    for (const spy of [log, warn, error]) {
      spy.mockReset().mockImplementation(() => undefined);
    }
  });

  afterAll(() => jest.restoreAllMocks());

  const handle = (response: FakeResponse, next = jest.fn()) => {
    requestLogging(fakeRequest, response as unknown as Response, next);
    return next;
  };

  it('gives each request a new id, returns it in a header and keeps it while the request runs', () => {
    const response = fakeResponse();
    let idInsideRequest: string | undefined;

    handle(
      response,
      jest.fn(() => (idInsideRequest = currentRequestId())),
    );

    const [header, requestId] = response.setHeader.mock.calls[0] as string[];
    expect(header).toBe('X-Request-Id');
    expect(requestId).toMatch(UUID);
    expect(idInsideRequest).toBe(requestId);
  });

  it('reuses the id of the invocation when there is one', () => {
    const response = fakeResponse();

    runWithRequestId('lambda-request-id', () => handle(response));

    expect(response.setHeader).toHaveBeenCalledWith(
      'X-Request-Id',
      'lambda-request-id',
    );
  });

  it('logs the method, path, status and duration when the response finishes, under the request id', () => {
    const response = fakeResponse();
    let idWhenLogged: string | undefined;
    log.mockImplementation(() => (idWhenLogged = currentRequestId()));

    runWithRequestId('req-001', () => handle(response));
    response.emit('finish');

    expect(log).toHaveBeenCalledWith({
      event: 'http_request',
      method: 'POST',
      path: '/transactions',
      statusCode: 200,
      durationMs: expect.any(Number) as number,
    });
    expect(idWhenLogged).toBe('req-001');
  });

  it.each([
    [201, 'log'],
    [404, 'warn'],
    [409, 'warn'],
    [500, 'error'],
    [502, 'error'],
  ])('logs a %i response as %s', (statusCode, level) => {
    const response = fakeResponse();
    response.statusCode = statusCode;

    handle(response);
    response.emit('finish');

    const spies = { log, warn, error };
    expect(spies[level as keyof typeof spies]).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode }),
    );
  });

  it('does not log before the response finishes', () => {
    handle(fakeResponse());

    expect(log).not.toHaveBeenCalled();
  });
});
