import { Customer } from '../../domain/entities/customer';
import { Delivery } from '../../domain/entities/delivery';
import { Product } from '../../domain/entities/product';
import { Transaction } from '../../domain/entities/transaction';
import { TransactionStatus } from '../../domain/enums/transaction-status';
import { ProductNotFoundError } from '../../domain/errors/product-not-found.error';
import { CustomerRepository } from '../../domain/ports/customer.repository';
import { IdGenerator } from '../../domain/ports/id-generator';
import { PaymentGateway } from '../../domain/ports/payment-gateway';
import { ProductRepository } from '../../domain/ports/product.repository';
import {
  TransactionRepository,
  TransactionWithDelivery,
} from '../../domain/ports/transaction.repository';
import { applyPaymentResult, settleDelivery } from '../payment/payment-result';

export const PAYMENT_PROVIDER_UNAVAILABLE_MESSAGE =
  'Payment provider unavailable';

export type CreateTransactionInput = {
  productId: string;
  quantity: number;
  cardToken: string;
  customer: {
    email: string;
    fullName: string;
    phoneNumber: string;
  };
  delivery: {
    addressLine: string;
    city: string;
    region: string;
    postalCode?: string;
  };
};

export type CheckoutSettings = {
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  reservationMinutes: number;
};

export class CreateTransactionUseCase {
  constructor(
    private readonly productRepository: ProductRepository,
    private readonly customerRepository: CustomerRepository,
    private readonly transactionRepository: TransactionRepository,
    private readonly paymentGateway: PaymentGateway,
    private readonly idGenerator: IdGenerator,
    private readonly settings: CheckoutSettings,
  ) {}

  async execute(
    input: CreateTransactionInput,
  ): Promise<TransactionWithDelivery> {
    const product = await this.findProduct(input.productId);
    this.assertCanReserve(product, input.quantity);
    const customer = await this.saveCustomer(input.customer);

    const transaction = Transaction.create(
      this.idGenerator.generate(),
      product,
      customer,
      input.quantity,
      this.settings.baseFeeInCents,
      this.settings.deliveryFeeInCents,
      this.settings.reservationMinutes,
    );
    const delivery = Delivery.create(
      this.idGenerator.generate(),
      transaction.id,
      input.delivery.addressLine,
      input.delivery.city,
      input.delivery.region,
      input.delivery.postalCode,
    );
    await this.transactionRepository.create(transaction, delivery);

    const charged = await this.charge(transaction, input.cardToken);
    return this.saveResult(charged, delivery);
  }

  private async findProduct(productId: string): Promise<Product> {
    const product = await this.productRepository.findById(productId);
    if (!product) {
      throw new ProductNotFoundError(productId);
    }
    return product;
  }

  private assertCanReserve(product: Product, quantity: number): void {
    product.reserve(quantity);
  }

  private async saveCustomer(
    data: CreateTransactionInput['customer'],
  ): Promise<Customer> {
    const existing = await this.customerRepository.findByEmail(
      Customer.normalizeEmail(data.email),
    );
    const customer = existing
      ? existing.updateContact(data.fullName, data.phoneNumber)
      : Customer.create(
          this.idGenerator.generate(),
          data.email,
          data.fullName,
          data.phoneNumber,
        );
    await this.customerRepository.save(customer);
    return customer;
  }

  private charge(
    transaction: Transaction,
    cardToken: string,
  ): Promise<Transaction> {
    return this.paymentGateway.createPayment(transaction, cardToken).then(
      (payment) => applyPaymentResult(transaction, payment),
      () => transaction.fail(PAYMENT_PROVIDER_UNAVAILABLE_MESSAGE),
    );
  }

  private async saveResult(
    transaction: Transaction,
    delivery: Delivery,
  ): Promise<TransactionWithDelivery> {
    if (transaction.status === TransactionStatus.PENDING) {
      await this.transactionRepository.savePayment(transaction);
      return { transaction, delivery };
    }
    const closedDelivery = settleDelivery(transaction, delivery);
    await this.transactionRepository.close(transaction, closedDelivery);
    return { transaction, delivery: closedDelivery };
  }
}
