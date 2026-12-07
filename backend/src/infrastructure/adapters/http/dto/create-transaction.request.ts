import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const MAX_UNITS_PER_PURCHASE = 10;

export class CustomerRequest {
  @ApiProperty({ example: 'ana@example.com' })
  @IsEmail()
  @MaxLength(254)
  readonly email!: string;

  @ApiProperty({ example: 'Ana Gómez' })
  @IsString()
  @Length(3, 100)
  readonly fullName!: string;

  @ApiProperty({ example: '3001234567', description: '7 a 15 dígitos' })
  @Matches(/^\+?\d{7,15}$/, { message: 'phoneNumber must have 7 to 15 digits' })
  readonly phoneNumber!: string;
}

export class DeliveryRequest {
  @ApiProperty({ example: 'Calle 10 # 20-30' })
  @IsString()
  @Length(5, 200)
  readonly addressLine!: string;

  @ApiProperty({ example: 'Medellín' })
  @IsString()
  @Length(2, 100)
  readonly city!: string;

  @ApiProperty({ example: 'Antioquia' })
  @IsString()
  @Length(2, 100)
  readonly region!: string;

  @ApiPropertyOptional({ example: '050021' })
  @IsOptional()
  @Matches(/^\d{4,10}$/, { message: 'postalCode must have 4 to 10 digits' })
  readonly postalCode?: string;
}

export class CreateTransactionRequest {
  @ApiProperty({ example: 'mechanical-keyboard' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  readonly productId!: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: MAX_UNITS_PER_PURCHASE })
  @IsInt()
  @Min(1)
  @Max(MAX_UNITS_PER_PURCHASE)
  readonly quantity!: number;

  @ApiProperty({
    example: 'tok_test_123',
    description:
      'Token de la tarjeta generado en el navegador por la pasarela de pagos',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  readonly cardToken!: string;

  @ApiProperty({ type: CustomerRequest })
  @IsObject()
  @ValidateNested()
  @Type(() => CustomerRequest)
  readonly customer!: CustomerRequest;

  @ApiProperty({ type: DeliveryRequest })
  @IsObject()
  @ValidateNested()
  @Type(() => DeliveryRequest)
  readonly delivery!: DeliveryRequest;
}
