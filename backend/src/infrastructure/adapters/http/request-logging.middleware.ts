import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import {
  currentRequestId,
  runWithRequestId,
} from '../../logging/request-context';

export const REQUEST_ID_HEADER = 'X-Request-Id';

const logger = new Logger('HTTP');

const levelFor = (statusCode: number): 'error' | 'warn' | 'log' => {
  if (statusCode >= 500) return 'error';
  if (statusCode >= 400) return 'warn';
  return 'log';
};

/** Logs one line per request without its body, headers or query string, which may carry personal data. */
export const requestLogging = (
  request: Request,
  response: Response,
  next: NextFunction,
): void => {
  const requestId = currentRequestId() ?? randomUUID();
  const startedAt = performance.now();
  response.setHeader(REQUEST_ID_HEADER, requestId);
  response.on('finish', () =>
    runWithRequestId(requestId, () =>
      logger[levelFor(response.statusCode)]({
        event: 'http_request',
        method: request.method,
        path: request.path,
        statusCode: response.statusCode,
        durationMs: Math.round(performance.now() - startedAt),
      }),
    ),
  );
  runWithRequestId(requestId, next);
};
