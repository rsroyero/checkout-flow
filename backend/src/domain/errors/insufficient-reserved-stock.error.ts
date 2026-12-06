import { DomainError } from './domain-error';

export class InsufficientReservedStockError extends DomainError {
  constructor(
    readonly productId: string,
    readonly requested: number,
    readonly reserved: number,
  ) {
    super(
      `Product ${productId} has ${reserved} units reserved, ${requested} requested`,
    );
  }
}
