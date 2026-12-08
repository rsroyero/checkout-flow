import { ConsoleLogger, LogLevel } from '@nestjs/common';
import { currentRequestId } from './request-context';

type JsonLogOptions = {
  context: string;
  logLevel: LogLevel;
  writeStreamType?: 'stdout' | 'stderr';
  errorStack?: unknown;
};

/** JSON logs for CloudWatch, each line tagged with the id of the request it belongs to. */
export class TraceLogger extends ConsoleLogger {
  constructor() {
    super({ json: true, colors: false });
  }

  protected getJsonLogObject(message: unknown, options: JsonLogOptions) {
    const requestId = currentRequestId();
    return {
      ...super.getJsonLogObject(message, options),
      ...(requestId && { requestId }),
    };
  }
}
