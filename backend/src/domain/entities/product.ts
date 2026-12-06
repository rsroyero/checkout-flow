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
    readonly availableStock: number,
    readonly reservedStock: number,
    readonly createdAt: Date,
    readonly updatedAt: Date,
  ) {}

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

  confirmReservation(quantity: number, now: Date = new Date()): Product {
    this.assertReserved(quantity);
    return this.withStock(
      this.availableStock,
      this.reservedStock - quantity,
      now,
    );
  }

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
