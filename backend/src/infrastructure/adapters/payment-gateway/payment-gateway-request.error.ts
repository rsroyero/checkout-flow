export class PaymentGatewayRequestError extends Error {
  constructor(
    readonly operation: string,
    readonly status: number,
  ) {
    super(`Payment gateway ${operation} failed with HTTP ${status}`);
    this.name = 'PaymentGatewayRequestError';
  }
}
