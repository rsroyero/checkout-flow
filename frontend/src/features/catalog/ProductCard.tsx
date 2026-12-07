import { useState } from 'react';
import type { Product } from '../../services/api-client';
import { formatMoney } from '../../shared/money';

export const MAX_UNITS_PER_PURCHASE = 10;

type Props = {
  product: Product;
  onBuy(productId: string, quantity: number): void;
};

export function ProductCard({ product, onBuy }: Props) {
  const maxUnits = Math.min(product.availableStock, MAX_UNITS_PER_PURCHASE);
  const [quantity, setQuantity] = useState(1);
  const units = Math.min(quantity, Math.max(maxUnits, 1));
  const isSoldOut = product.availableStock === 0;
  const headingId = `product-${product.id}`;

  return (
    <article className="product" aria-labelledby={headingId}>
      <div className="product__art">
        <img
          src={product.imageUrl}
          alt=""
          width="400"
          height="300"
          decoding="async"
        />
      </div>
      <div className="product__body">
        <h2 id={headingId} className="product__name">
          {product.name}
        </h2>
        <p className="product__description">{product.description}</p>
        <p className="product__price">
          {formatMoney(product.priceInCents, product.currency)}
        </p>
        <p className={`stock${isSoldOut ? ' stock--out' : ''}`}>
          {isSoldOut
            ? 'Agotado'
            : `${product.availableStock} ${product.availableStock === 1 ? 'unidad disponible' : 'unidades disponibles'}`}
        </p>
      </div>
      {!isSoldOut && (
        <div className="product__actions">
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
      )}
    </article>
  );
}
