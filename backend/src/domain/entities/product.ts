import { InsufficientReservedStockError } from '../errors/insufficient-reserved-stock.error';
import { InsufficientStockError } from '../errors/insufficient-stock.error';
import { InvalidQuantityError } from '../errors/invalid-quantity.error';

export class Product {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly description: string,
    readonly imageUrl: string,
    readonly priceInCents: number,
    readonly currency: string,
    /** Units that can be bought; the stock shown to the customer. */
    readonly availableStock: number,
    /** Units held by transactions waiting for the payment result. */
    readonly reservedStock: number,
    readonly createdAt: Date,
    readonly updatedAt: Date,
  ) {}

  /** Holds units for a new transaction: they stop being available. */
  reserve(quantity: number, now: Date = new Date()): Product {
    this.assertValidQuantity(quantity);
    if (quantity > this.availableStock) {
      throw new InsufficientStockError(this.id, quantity, this.availableStock);
    }
    return this.withStock(
      this.availableStock - quantity,
      this.reservedStock + quantity,
      now,
    );
  }

  /** The payment was approved: the reserved units are sold. */
  confirmReservation(quantity: number, now: Date = new Date()): Product {
    this.assertReserved(quantity);
    return this.withStock(
      this.availableStock,
      this.reservedStock - quantity,
      now,
    );
  }

  /** The payment failed or the reservation expired: the units are available again. */
  releaseReservation(quantity: number, now: Date = new Date()): Product {
    this.assertReserved(quantity);
    return this.withStock(
      this.availableStock + quantity,
      this.reservedStock - quantity,
      now,
    );
  }

  private assertValidQuantity(quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new InvalidQuantityError(quantity);
    }
  }

  private assertReserved(quantity: number): void {
    this.assertValidQuantity(quantity);
    if (quantity > this.reservedStock) {
      throw new InsufficientReservedStockError(
        this.id,
        quantity,
        this.reservedStock,
      );
    }
  }

  private withStock(
    availableStock: number,
    reservedStock: number,
    updatedAt: Date,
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
      updatedAt,
    );
  }
}
