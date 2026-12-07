export class PaymentGatewayRequestError extends Error {
  constructor(
    readonly path: string,
    readonly status: number,
  ) {
    super(`Payment gateway request to ${path} failed with HTTP ${status}`);
    this.name = 'PaymentGatewayRequestError';
  }
}
