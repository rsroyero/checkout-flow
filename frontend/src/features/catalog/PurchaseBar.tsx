import { useState } from 'react';
import type { Product } from '../../services/api-client';
import { formatMoney } from '../../shared/money';

export const MAX_UNITS_PER_PURCHASE = 10;

type Props = {
  product: Product;
  onBuy(productId: string, quantity: number): void;
};

export function PurchaseBar({ product, onBuy }: Props) {
  const maxUnits = Math.min(product.availableStock, MAX_UNITS_PER_PURCHASE);
  const [quantity, setQuantity] = useState(1);
  const units = Math.min(quantity, maxUnits);

  return (
    <section className="purchase-bar" aria-label="Tu compra">
      <p className="purchase-bar__product">
        <span className="purchase-bar__name">{product.name}</span>
        <span className="purchase-bar__amount">
          {formatMoney(product.priceInCents * units, product.currency)}
        </span>
      </p>
      <div className="purchase-bar__actions">
        <div className="stepper" role="group" aria-label="Cantidad">
          <button
            type="button"
            className="stepper__button"
            aria-label="Quitar una unidad"
            disabled={units <= 1}
            onClick={() => setQuantity(units - 1)}
          >
            −
          </button>
          <output className="stepper__value" aria-live="polite">
            {units}
          </output>
          <button
            type="button"
            className="stepper__button"
            aria-label="Agregar una unidad"
            disabled={units >= maxUnits}
            onClick={() => setQuantity(units + 1)}
          >
            +
          </button>
        </div>
        <button
          type="button"
          className="key key--primary"
          onClick={() => onBuy(product.id, units)}
        >
          Pagar con tarjeta de crédito
        </button>
      </div>
    </section>
  );
}
