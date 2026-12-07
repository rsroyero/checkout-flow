import { DynamicModule, Module } from '@nestjs/common';
import { CreateTransactionUseCase } from './application/use-cases/create-transaction.use-case';
import { GetProductUseCase } from './application/use-cases/get-product.use-case';
import { GetTransactionUseCase } from './application/use-cases/get-transaction.use-case';
import { ListProductsUseCase } from './application/use-cases/list-products.use-case';
import {
  CUSTOMER_REPOSITORY,
  CustomerRepository,
} from './domain/ports/customer.repository';
import { ID_GENERATOR, IdGenerator } from './domain/ports/id-generator';
import {
  PAYMENT_GATEWAY,
  PaymentGateway,
} from './domain/ports/payment-gateway';
import {
  PRODUCT_REPOSITORY,
  ProductRepository,
} from './domain/ports/product.repository';
import {
  TRANSACTION_REPOSITORY,
  TransactionRepository,
} from './domain/ports/transaction.repository';
import { FeesController } from './infrastructure/adapters/http/fees.controller';
import { ProductsController } from './infrastructure/adapters/http/products.controller';
import { TransactionsController } from './infrastructure/adapters/http/transactions.controller';
import { UuidIdGenerator } from './infrastructure/adapters/id-generator/uuid-id-generator';
import { HttpPaymentGateway } from './infrastructure/adapters/payment-gateway/http-payment-gateway';
import { persistenceProviders } from './infrastructure/adapters/persistence/persistence.providers';
import { APP_CONFIG, AppConfig } from './infrastructure/config/app-config';

@Module({})
export class AppModule {
  static register(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      controllers: [ProductsController, TransactionsController, FeesController],
      providers: [
        { provide: APP_CONFIG, useValue: config },
        ...persistenceProviders(config.persistence),
        {
          provide: PAYMENT_GATEWAY,
          useFactory: () => new HttpPaymentGateway(config.paymentGateway),
        },
        { provide: ID_GENERATOR, useClass: UuidIdGenerator },

        {
          provide: ListProductsUseCase,
          useFactory: (products: ProductRepository) =>
            new ListProductsUseCase(products),
          inject: [PRODUCT_REPOSITORY],
        },
        {
          provide: GetProductUseCase,
          useFactory: (products: ProductRepository) =>
            new GetProductUseCase(products),
          inject: [PRODUCT_REPOSITORY],
        },
        {
          provide: CreateTransactionUseCase,
          useFactory: (
            products: ProductRepository,
            customers: CustomerRepository,
            transactions: TransactionRepository,
            paymentGateway: PaymentGateway,
            idGenerator: IdGenerator,
          ) =>
            new CreateTransactionUseCase(
              products,
              customers,
              transactions,
              paymentGateway,
              idGenerator,
              config.checkout,
            ),
          inject: [
            PRODUCT_REPOSITORY,
            CUSTOMER_REPOSITORY,
            TRANSACTION_REPOSITORY,
            PAYMENT_GATEWAY,
            ID_GENERATOR,
          ],
        },
        {
          provide: GetTransactionUseCase,
          useFactory: (
            transactions: TransactionRepository,
            paymentGateway: PaymentGateway,
          ) => new GetTransactionUseCase(transactions, paymentGateway),
          inject: [TRANSACTION_REPOSITORY, PAYMENT_GATEWAY],
        },
      ],
    };
  }
}
