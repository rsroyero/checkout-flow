import { TransactionStatus } from '../enums/transaction-status';
import { InsufficientReservedStockError } from '../errors/insufficient-reserved-stock.error';
import { InsufficientStockError } from '../errors/insufficient-stock.error';
import { InvalidQuantityError } from '../errors/invalid-quantity.error';
import type { Transaction } from './transaction';

export class Product {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly description: string,
    readonly imageUrl: string,
    readonly priceInCents: number,
    readonly currency: string,
    readonly availableStock: number,
    readonly reservedStock: number,
    readonly createdAt: Date,
    readonly updatedAt: Date,
  ) {}

  reserve(quantity: number, now: Date = new Date()): Product {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new InvalidQuantityError(quantity);
    }
    if (quantity > this.availableStock) {
      throw new InsufficientStockError(this.id, quantity, this.availableStock);
    }
    return this.withStock(
      this.availableStock - quantity,
      this.reservedStock + quantity,
      now,
    );
  }

  /** Sells the reserved units if the transaction was approved; otherwise returns them to the available stock. */
  closeReservation(transaction: Transaction, now: Date = new Date()): Product {
    const { quantity } = transaction;
    if (quantity > this.reservedStock) {
      throw new InsufficientReservedStockError(
        this.id,
        quantity,
        this.reservedStock,
      );
    }
    const isSold = transaction.status === TransactionStatus.APPROVED;
    return this.withStock(
      isSold ? this.availableStock : this.availableStock + quantity,
      this.reservedStock - quantity,
      now,
    );
  }

  private withStock(
    availableStock: number,
    reservedStock: number,
    now: Date,
  ): Product {
    return new Product(
      this.id,
      this.name,
      this.description,
      this.imageUrl,
      this.priceInCents,
      this.currency,
      availableStock,
      reservedStock,
      this.createdAt,
      now,
    );
  }
}
