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
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new InvalidQuantityError(quantity);
    }
    if (quantity > this.availableStock) {
      throw new InsufficientStockError(this.id, quantity, this.availableStock);
    }
    return new Product(
      this.id,
      this.name,
      this.description,
      this.imageUrl,
      this.priceInCents,
      this.currency,
      this.availableStock - quantity,
      this.reservedStock + quantity,
      this.createdAt,
      now,
    );
  }
}
