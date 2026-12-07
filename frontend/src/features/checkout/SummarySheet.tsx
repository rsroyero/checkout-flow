import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { cardLabel } from '../../shared/card-label';
import { formatMoney } from '../../shared/money';
import {
  checkoutReset,
  detailsEditRequested,
  payOrder,
  selectCheckout,
} from './checkout.slice';
import { selectOrderSummary } from './order-summary';

export function SummarySheet() {
  const dispatch = useAppDispatch();
  const { step, card, delivery, error } = useAppSelector(selectCheckout);
  const summary = useAppSelector(selectOrderSummary);
  const isProcessing = step === 'processing';

  return (
    <div className="backdrop">
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="summary-title"
        aria-busy={isProcessing}
      >
        {isProcessing ? (
          <div className="processing" role="status">
            <span className="processing__keys" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <h2 id="summary-title">Procesando tu pago</h2>
            <p>No cierres esta página. Tarda unos segundos.</p>
          </div>
        ) : (
          <>
            <h2 id="summary-title">Resumen del pago</h2>
            {summary ? (
              <dl className="receipt">
                <div>
                  <dt>
                    {summary.product.name} × {summary.quantity}
                  </dt>
                  <dd>
                    {formatMoney(
                      summary.productAmountInCents,
                      summary.product.currency,
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Tarifa base</dt>
                  <dd>
                    {formatMoney(
                      summary.baseFeeInCents,
                      summary.product.currency,
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Envío</dt>
                  <dd>
                    {formatMoney(
                      summary.deliveryFeeInCents,
                      summary.product.currency,
                    )}
                  </dd>
                </div>
                <div className="receipt__total">
                  <dt>Total</dt>
                  <dd>
                    {formatMoney(
                      summary.totalAmountInCents,
                      summary.product.currency,
                    )}
                  </dd>
                </div>
              </dl>
            ) : (
              <p role="status">Cargando el resumen…</p>
            )}
            <ul className="sheet__details">
              <li>Pagas con {cardLabel(card?.brand, card?.lastFour)}</li>
              {delivery && (
                <li>
                  Entrega en {delivery.addressLine}, {delivery.city},{' '}
                  {delivery.region}
                </li>
              )}
            </ul>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="sheet__actions">
              <button
                type="button"
                className="key key--primary key--block"
                disabled={!summary || !card}
                onClick={() => void dispatch(payOrder())}
              >
                {summary
                  ? `Pagar ${formatMoney(summary.totalAmountInCents, summary.product.currency)}`
                  : 'Pagar'}
              </button>
              <button
                type="button"
                className="key key--block"
                onClick={() => dispatch(detailsEditRequested())}
              >
                Editar datos
              </button>
              <button
                type="button"
                className="link-button"
                onClick={() => dispatch(checkoutReset())}
              >
                Cancelar compra
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
