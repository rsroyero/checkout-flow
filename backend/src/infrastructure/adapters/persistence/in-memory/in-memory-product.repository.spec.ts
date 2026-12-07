import { ProductNotFoundError } from '../../../../domain/errors/product-not-found.error';
import { seedProducts } from '../products.seed';
import { InMemoryProductRepository } from './in-memory-product.repository';

describe('InMemoryProductRepository', () => {
  const products = seedProducts();
  let repository: InMemoryProductRepository;

  beforeEach(() => {
    repository = new InMemoryProductRepository(products);
  });

  describe('findAll', () => {
    it('returns every product', async () => {
      await expect(repository.findAll()).resolves.toEqual(products);
    });
  });

  describe('findById', () => {
    it('returns the product with that id', async () => {
      await expect(repository.findById(products[0].id)).resolves.toBe(
        products[0],
      );
    });

    it('returns null when the product does not exist', async () => {
      await expect(repository.findById('missing')).resolves.toBeNull();
    });
  });

  describe('get', () => {
    it('fails when the product does not exist', () => {
      expect(() => repository.get('missing')).toThrow(
        new ProductNotFoundError('missing'),
      );
    });
  });

  describe('replace', () => {
    it('stores the new version of the product', () => {
      const reserved = products[0].applyStockChange({
        available: -2,
        reserved: 2,
      });

      repository.replace(reserved);

      expect(repository.get(products[0].id)).toBe(reserved);
    });
  });
});
