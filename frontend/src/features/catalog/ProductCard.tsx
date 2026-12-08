import type { Product } from '../../services/api-client';
import { formatMoney } from '../../shared/money';

type Props = {
  product: Product;
  selected: boolean;
  onSelect(productId: string): void;
};

export function ProductCard({ product, selected, onSelect }: Props) {
  const isSoldOut = product.availableStock === 0;
  const headingId = `product-${product.id}`;
  const className = [
    'product',
    selected && 'product--selected',
    isSoldOut && 'product--sold-out',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article className={className} aria-labelledby={headingId}>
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
          <label className="product__pick">
            <input
              type="radio"
              name="product"
              value={product.id}
              checked={selected}
              disabled={isSoldOut}
              onChange={() => onSelect(product.id)}
            />
            {product.name}
          </label>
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
    </article>
  );
}
