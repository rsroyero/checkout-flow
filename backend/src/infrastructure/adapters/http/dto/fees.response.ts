import { ApiProperty } from '@nestjs/swagger';

export class FeesResponse {
  @ApiProperty({ example: 300000 })
  readonly baseFeeInCents: number;

  @ApiProperty({ example: 1000000 })
  readonly deliveryFeeInCents: number;

  constructor(baseFeeInCents: number, deliveryFeeInCents: number) {
    this.baseFeeInCents = baseFeeInCents;
    this.deliveryFeeInCents = deliveryFeeInCents;
  }
}
