import { ApiProperty } from '@nestjs/swagger';
import { Product } from '../../../../domain/entities/product';

export class ProductResponse {
  @ApiProperty({ example: 'mechanical-keyboard' })
  readonly id: string;

  @ApiProperty({ example: 'Teclado mecánico' })
  readonly name: string;

  @ApiProperty()
  readonly description: string;

  @ApiProperty({ example: '/images/products/mechanical-keyboard.webp' })
  readonly imageUrl: string;

  @ApiProperty({ example: 18990000 })
  readonly priceInCents: number;

  @ApiProperty({ example: 'COP' })
  readonly currency: string;

  @ApiProperty({ example: 10 })
  readonly availableStock: number;

  constructor(product: Product) {
    this.id = product.id;
    this.name = product.name;
    this.description = product.description;
    this.imageUrl = product.imageUrl;
    this.priceInCents = product.priceInCents;
    this.currency = product.currency;
    this.availableStock = product.availableStock;
  }
}
