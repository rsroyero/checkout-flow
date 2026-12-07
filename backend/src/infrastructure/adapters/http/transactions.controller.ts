import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CreateTransactionUseCase } from '../../../application/use-cases/create-transaction.use-case';
import { GetTransactionUseCase } from '../../../application/use-cases/get-transaction.use-case';
import { CreateTransactionRequest } from './dto/create-transaction.request';
import { TransactionResponse } from './dto/transaction.response';

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
  ) {}

  @Post()
  @ApiCreatedResponse({
    type: TransactionResponse,
    description:
      'Transacción creada y cobrada; el resultado del pago está en status',
  })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  @ApiNotFoundResponse({ description: 'El producto no existe' })
  @ApiConflictResponse({ description: 'No hay stock suficiente' })
  async create(
    @Body() request: CreateTransactionRequest,
  ): Promise<TransactionResponse> {
    return new TransactionResponse(
      await this.createTransaction.execute(request),
    );
  }

  @Get(':id')
  @ApiOkResponse({
    type: TransactionResponse,
    description: 'Si sigue PENDING, consulta la pasarela y actualiza el estado',
  })
  @ApiNotFoundResponse({ description: 'La transacción no existe' })
  @ApiBadGatewayResponse({ description: 'La pasarela de pagos no responde' })
  async findOne(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<TransactionResponse> {
    return new TransactionResponse(await this.getTransaction.execute(id));
  }
}
