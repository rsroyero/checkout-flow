import { InsufficientReservedStockError } from '../errors/insufficient-reserved-stock.error';
import { InsufficientStockError } from '../errors/insufficient-stock.error';
import type { StockChange } from './transaction';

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

  /** Throws if the change would leave fewer available or reserved units than zero. */
  applyStockChange(change: StockChange, now: Date = new Date()): Product {
    const availableStock = this.availableStock + change.available;
    const reservedStock = this.reservedStock + change.reserved;
    if (availableStock < 0) {
      throw new InsufficientStockError(this.id, -change.available);
    }
    if (reservedStock < 0) {
      throw new InsufficientReservedStockError(
        this.id,
        -change.reserved,
        this.reservedStock,
      );
    }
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
