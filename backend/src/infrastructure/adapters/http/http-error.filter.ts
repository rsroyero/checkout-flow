import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { DomainError } from '../../../domain/errors/domain-error';
import { InsufficientStockError } from '../../../domain/errors/insufficient-stock.error';
import { InvalidQuantityError } from '../../../domain/errors/invalid-quantity.error';
import { ProductNotFoundError } from '../../../domain/errors/product-not-found.error';
import { TransactionNotFoundError } from '../../../domain/errors/transaction-not-found.error';
import { TransactionNotPendingError } from '../../../domain/errors/transaction-not-pending.error';
import { PaymentGatewayRequestError } from '../payment-gateway/payment-gateway-request.error';

type ErrorClass = abstract new (...args: never[]) => Error;

const STATUS_BY_ERROR: [ErrorClass, HttpStatus][] = [
  [ProductNotFoundError, HttpStatus.NOT_FOUND],
  [TransactionNotFoundError, HttpStatus.NOT_FOUND],
  [InvalidQuantityError, HttpStatus.BAD_REQUEST],
  [InsufficientStockError, HttpStatus.CONFLICT],
  [TransactionNotPendingError, HttpStatus.CONFLICT],
  [PaymentGatewayRequestError, HttpStatus.BAD_GATEWAY],
];

const statusOf = (exception: unknown): HttpStatus =>
  STATUS_BY_ERROR.find(
    ([errorClass]) => exception instanceof errorClass,
  )?.[1] ?? HttpStatus.INTERNAL_SERVER_ERROR;

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      response.status(exception.getStatus()).json(exception.getResponse());
      return;
    }

    const statusCode = statusOf(exception);
    if (exception instanceof DomainError) {
      response.status(statusCode).json({
        statusCode,
        error: exception.name,
        message: exception.message,
      });
      return;
    }

    this.logger.error(
      {
        event: 'unexpected_error',
        error: exception instanceof Error ? exception.name : typeof exception,
        message: exception instanceof Error ? exception.message : undefined,
      },
      exception instanceof Error ? exception.stack : undefined,
    );
    response.status(statusCode).json({
      statusCode,
      error:
        statusCode === HttpStatus.BAD_GATEWAY
          ? 'PaymentProviderError'
          : 'InternalServerError',
      message:
        statusCode === HttpStatus.BAD_GATEWAY
          ? 'Payment provider unavailable'
          : 'Internal server error',
    });
  }
}
