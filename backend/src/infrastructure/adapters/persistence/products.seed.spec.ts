import { seedProducts } from './products.seed';

describe('seedProducts', () => {
  it('returns a small catalog of products with stock and no reservations', () => {
    const products = seedProducts();

    expect(products).toHaveLength(3);
    for (const product of products) {
      expect(product.availableStock).toBeGreaterThan(0);
      expect(product.reservedStock).toBe(0);
      expect(product.priceInCents).toBeGreaterThan(0);
      expect(product.currency).toBe('COP');
      expect(product.imageUrl).toBe(`/images/products/${product.id}.webp`);
    }
  });

  it('uses a unique id for each product', () => {
    const ids = seedProducts().map(({ id }) => id);

    expect(new Set(ids).size).toBe(ids.length);
  });
});
