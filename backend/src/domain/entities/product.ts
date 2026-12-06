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
}
