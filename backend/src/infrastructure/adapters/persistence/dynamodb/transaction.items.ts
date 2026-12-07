import { Delivery } from '../../../../domain/entities/delivery';
import { Transaction } from '../../../../domain/entities/transaction';
import { DeliveryStatus } from '../../../../domain/enums/delivery-status';
import { TransactionStatus } from '../../../../domain/enums/transaction-status';

export enum RecordType {
  TRANSACTION = 'TRANSACTION',
  DELIVERY = 'DELIVERY',
}

export type TransactionItem = {
  transactionId: string;
  recordType: RecordType.TRANSACTION;
  status: TransactionStatus;
  pendingStatus?: TransactionStatus.PENDING;
  expiresAt: string;
  productId: string;
  customerId: string;
  customerEmail: string;
  quantity: number;
  unitPriceInCents: number;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalAmountInCents: number;
  currency: string;
  cardBrand?: string;
  cardLastFour?: string;
  gatewayTransactionId?: string;
  statusMessage?: string;
  createdAt: string;
  updatedAt: string;
};

export type DeliveryItem = {
  transactionId: string;
  recordType: RecordType.DELIVERY;
  deliveryId: string;
  addressLine: string;
  city: string;
  region: string;
  postalCode?: string;
  status: DeliveryStatus;
  createdAt: string;
  updatedAt: string;
};

export const toTransactionItem = (
  transaction: Transaction,
): TransactionItem => ({
  transactionId: transaction.id,
  recordType: RecordType.TRANSACTION,
  status: transaction.status,
  ...pendingIndexKey(transaction),
  expiresAt: transaction.expiresAt.toISOString(),
  productId: transaction.productId,
  customerId: transaction.customerId,
  customerEmail: transaction.customerEmail,
  quantity: transaction.quantity,
  unitPriceInCents: transaction.unitPriceInCents,
  productAmountInCents: transaction.productAmountInCents,
  baseFeeInCents: transaction.baseFeeInCents,
  deliveryFeeInCents: transaction.deliveryFeeInCents,
  totalAmountInCents: transaction.totalAmountInCents,
  currency: transaction.currency,
  cardBrand: transaction.cardBrand,
  cardLastFour: transaction.cardLastFour,
  gatewayTransactionId: transaction.gatewayTransactionId,
  statusMessage: transaction.statusMessage,
  createdAt: transaction.createdAt.toISOString(),
  updatedAt: transaction.updatedAt.toISOString(),
});

/** Only pending transactions carry pendingStatus, so the pending-expiration-index stays sparse. */
const pendingIndexKey = (
  transaction: Transaction,
): Pick<TransactionItem, 'pendingStatus'> =>
  transaction.status === TransactionStatus.PENDING
    ? { pendingStatus: TransactionStatus.PENDING }
    : {};

export const toTransaction = (item: TransactionItem): Transaction =>
  new Transaction(
    item.transactionId,
    item.status,
    item.productId,
    item.customerId,
    item.customerEmail,
    item.quantity,
    item.unitPriceInCents,
    item.productAmountInCents,
    item.baseFeeInCents,
    item.deliveryFeeInCents,
    item.totalAmountInCents,
    item.currency,
    new Date(item.expiresAt),
    new Date(item.createdAt),
    new Date(item.updatedAt),
    item.cardBrand,
    item.cardLastFour,
    item.gatewayTransactionId,
    item.statusMessage,
  );

export const toDeliveryItem = (delivery: Delivery): DeliveryItem => ({
  transactionId: delivery.transactionId,
  recordType: RecordType.DELIVERY,
  deliveryId: delivery.id,
  addressLine: delivery.addressLine,
  city: delivery.city,
  region: delivery.region,
  postalCode: delivery.postalCode,
  status: delivery.status,
  createdAt: delivery.createdAt.toISOString(),
  updatedAt: delivery.updatedAt.toISOString(),
});

export const toDelivery = (item: DeliveryItem): Delivery =>
  new Delivery(
    item.deliveryId,
    item.transactionId,
    item.addressLine,
    item.city,
    item.region,
    item.status,
    new Date(item.createdAt),
    new Date(item.updatedAt),
    item.postalCode,
  );
