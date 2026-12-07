import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  loadCatalog,
  selectCatalogStatus,
  selectProducts,
} from './catalog.slice';
import { ProductCard } from './ProductCard';
import './catalog.css';

type Props = { onBuy(productId: string, quantity: number): void };

export function CatalogPage({ onBuy }: Props) {
  const dispatch = useAppDispatch();
  const products = useAppSelector(selectProducts);
  const status = useAppSelector(selectCatalogStatus);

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

  return (
    <section className="catalog" aria-label="Productos">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} onBuy={onBuy} />
      ))}
    </section>
  );
}
