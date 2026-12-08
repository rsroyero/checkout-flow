import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { Product } from '../../services/api-client';
import {
  loadCatalog,
  selectCatalogStatus,
  selectProducts,
} from './catalog.slice';
import { ProductCard } from './ProductCard';
import { PurchaseBar } from './PurchaseBar';
import './catalog.css';

type Props = { onBuy(productId: string, quantity: number): void };

const isInStock = (product: Product) => product.availableStock > 0;

export function CatalogPage({ onBuy }: Props) {
  const dispatch = useAppDispatch();
  const products = useAppSelector(selectProducts);
  const status = useAppSelector(selectCatalogStatus);
  const [selectedId, setSelectedId] = useState<string>();

  if (status === 'failed') {
    return (
      <div className="notice" role="alert">
        <p>No pudimos cargar los productos. Revisa tu conexión.</p>
        <button
          type="button"
          className="key"
          onClick={() => void dispatch(loadCatalog())}
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <p className="notice" role="status">
        Cargando productos…
      </p>
    );
  }

  const selected =
    products.find(
      (product) => product.id === selectedId && isInStock(product),
    ) ?? products.find(isInStock);

  return (
    <>
      <div className="catalog" role="radiogroup" aria-label="Elige un producto">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            selected={product.id === selected?.id}
            onSelect={setSelectedId}
          />
        ))}
      </div>
      {selected && (
        <PurchaseBar key={selected.id} product={selected} onBuy={onBuy} />
      )}
    </>
  );
}
