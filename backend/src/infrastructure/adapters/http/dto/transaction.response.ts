import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Delivery } from '../../../../domain/entities/delivery';
import { DeliveryStatus } from '../../../../domain/enums/delivery-status';
import { TransactionStatus } from '../../../../domain/enums/transaction-status';
import { TransactionWithDelivery } from '../../../../domain/ports/transaction.repository';

export class DeliveryResponse {
  @ApiProperty()
  readonly id: string;

  @ApiProperty({ enum: DeliveryStatus })
  readonly status: DeliveryStatus;

  @ApiProperty()
  readonly addressLine: string;

  @ApiProperty()
  readonly city: string;

  @ApiProperty()
  readonly region: string;

  @ApiPropertyOptional()
  readonly postalCode?: string;

  constructor(delivery: Delivery) {
    this.id = delivery.id;
    this.status = delivery.status;
    this.addressLine = delivery.addressLine;
    this.city = delivery.city;
    this.region = delivery.region;
    this.postalCode = delivery.postalCode;
  }
}

export class TransactionResponse {
  @ApiProperty()
  readonly id: string;

  @ApiProperty({ enum: TransactionStatus })
  readonly status: TransactionStatus;

  @ApiPropertyOptional({ example: 'La transacción fue rechazada' })
  readonly statusMessage?: string;

  @ApiProperty()
  readonly productId: string;

  @ApiProperty()
  readonly quantity: number;

  @ApiProperty()
  readonly unitPriceInCents: number;

  @ApiProperty()
  readonly productAmountInCents: number;

  @ApiProperty()
  readonly baseFeeInCents: number;

  @ApiProperty()
  readonly deliveryFeeInCents: number;

  @ApiProperty()
  readonly totalAmountInCents: number;

  @ApiProperty({ example: 'COP' })
  readonly currency: string;

  @ApiPropertyOptional({ example: 'VISA' })
  readonly cardBrand?: string;

  @ApiPropertyOptional({ example: '4242' })
  readonly cardLastFour?: string;

  @ApiProperty()
  readonly createdAt: Date;

  @ApiProperty()
  readonly updatedAt: Date;

  @ApiProperty({ type: DeliveryResponse })
  readonly delivery: DeliveryResponse;

  constructor({ transaction, delivery }: TransactionWithDelivery) {
    this.id = transaction.id;
    this.status = transaction.status;
    this.statusMessage = transaction.statusMessage;
    this.productId = transaction.productId;
    this.quantity = transaction.quantity;
    this.unitPriceInCents = transaction.unitPriceInCents;
    this.productAmountInCents = transaction.productAmountInCents;
    this.baseFeeInCents = transaction.baseFeeInCents;
    this.deliveryFeeInCents = transaction.deliveryFeeInCents;
    this.totalAmountInCents = transaction.totalAmountInCents;
    this.currency = transaction.currency;
    this.cardBrand = transaction.cardBrand;
    this.cardLastFour = transaction.cardLastFour;
    this.createdAt = transaction.createdAt;
    this.updatedAt = transaction.updatedAt;
    this.delivery = new DeliveryResponse(delivery);
  }
}
