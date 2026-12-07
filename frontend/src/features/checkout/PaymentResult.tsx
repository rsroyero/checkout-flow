import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { TransactionStatus } from '../../services/api-client';
import { cardLabel } from '../../shared/card-label';
import { formatMoney } from '../../shared/money';
import { selectCheckout, trackTransaction } from './checkout.slice';

const COPY: Record<
  TransactionStatus,
  { title: string; body: string; symbol: string }
> = {
  APPROVED: {
    title: 'Pago aprobado',
    body: 'Ya estamos preparando tu pedido.',
    symbol: '✓',
  },
  DECLINED: {
    title: 'Pago rechazado',
    body: 'No se hizo ningún cobro. Puedes intentarlo con otra tarjeta.',
    symbol: '×',
  },
  ERROR: {
    title: 'No pudimos completar el pago',
    body: 'No se hizo ningún cobro. Inténtalo de nuevo en unos minutos.',
    symbol: '!',
  },
  PENDING: {
    title: 'Tu pago sigue en proceso',
    body: 'La pasarela aún no confirma el resultado. Consulta de nuevo en un momento.',
    symbol: '…',
  },
};

type Props = { onBackToStore(): void };

export function PaymentResult({ onBackToStore }: Props) {
  const dispatch = useAppDispatch();
  const { transaction } = useAppSelector(selectCheckout);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  const status = transaction?.status ?? 'ERROR';
  const copy = COPY[status];

  return (
    <section
      className={`result result--${status.toLowerCase()}`}
      aria-labelledby="result-title"
    >
      <span className="result__key" aria-hidden="true">
        {copy.symbol}
      </span>
      <h1 id="result-title" ref={heading} tabIndex={-1}>
        {copy.title}
      </h1>
      <p>{copy.body}</p>
      {transaction?.statusMessage && status !== 'APPROVED' && (
        <p className="result__reason">Motivo: {transaction.statusMessage}</p>
      )}

      {transaction && (
        <dl className="receipt receipt--compact">
          <div>
            <dt>Total</dt>
            <dd>
              {formatMoney(
                transaction.totalAmountInCents,
                transaction.currency,
              )}
            </dd>
          </div>
          <div>
            <dt>Tarjeta</dt>
            <dd>
              {cardLabel(transaction.cardBrand, transaction.cardLastFour)}
            </dd>
          </div>
          {status === 'APPROVED' && (
            <div>
              <dt>Entrega</dt>
              <dd>
                {transaction.delivery.addressLine}, {transaction.delivery.city}
              </dd>
            </div>
          )}
          <div>
            <dt>Referencia</dt>
            <dd className="result__reference">{transaction.id}</dd>
          </div>
        </dl>
      )}

      <div className="result__actions">
        {status === 'PENDING' && (
          <button
            type="button"
            className="key key--block"
            onClick={() => void dispatch(trackTransaction())}
          >
            Consultar de nuevo
          </button>
        )}
        <button
          type="button"
          className="key key--primary key--block"
          onClick={onBackToStore}
        >
          Volver a la tienda
        </button>
      </div>
    </section>
  );
}
