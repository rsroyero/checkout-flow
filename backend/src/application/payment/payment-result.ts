import { Delivery } from '../../domain/entities/delivery';
import { Transaction } from '../../domain/entities/transaction';
import { TransactionStatus } from '../../domain/enums/transaction-status';
import { PaymentResult } from '../../domain/ports/payment-gateway';

export const PAYMENT_DECLINED_MESSAGE = 'Payment declined';
export const PAYMENT_FAILED_MESSAGE = 'Payment failed';

export const applyPaymentResult = (
  transaction: Transaction,
  payment: PaymentResult,
): Transaction => {
  const { gatewayTransactionId, statusMessage } = payment;
  const withPayment = transaction.attachPayment(
    gatewayTransactionId,
    payment.cardBrand,
    payment.cardLastFour,
  );
  switch (payment.status) {
    case TransactionStatus.APPROVED:
      return withPayment.approve(gatewayTransactionId);
    case TransactionStatus.DECLINED:
      return withPayment.decline(
        gatewayTransactionId,
        statusMessage ?? PAYMENT_DECLINED_MESSAGE,
      );
    case TransactionStatus.ERROR:
      return withPayment.fail(statusMessage ?? PAYMENT_FAILED_MESSAGE);
    case TransactionStatus.PENDING:
      return withPayment;
  }
};

export const settleDelivery = (
  transaction: Transaction,
  delivery: Delivery,
): Delivery =>
  transaction.status === TransactionStatus.APPROVED
    ? delivery.assign()
    : delivery.cancel();
