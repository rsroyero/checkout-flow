import { DomainError } from './domain-error';

export class ProductNotFoundError extends DomainError {
  constructor(readonly productId: string) {
    super(`Product ${productId} does not exist`);
  }
}
