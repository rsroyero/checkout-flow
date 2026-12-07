import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { APP_CONFIG, type AppConfig } from '../../config/app-config';
import { FeesResponse } from './dto/fees.response';

@ApiTags('fees')
@Controller('fees')
export class FeesController {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  @Get()
  @ApiOkResponse({
    type: FeesResponse,
    description: 'Tarifa base y costo de envío que se suman al pagar',
  })
  findAll(): FeesResponse {
    const { baseFeeInCents, deliveryFeeInCents } = this.config.checkout;
    return new FeesResponse(baseFeeInCents, deliveryFeeInCents);
  }
}
