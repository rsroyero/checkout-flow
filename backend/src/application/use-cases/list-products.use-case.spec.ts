import { Product } from '../../domain/entities/product';
import { ProductRepository } from '../../domain/ports/product.repository';
import { ListProductsUseCase } from './list-products.use-case';

const createdAt = new Date('2026-12-06T15:00:00Z');

const buildProduct = (id: string) =>
  new Product(
    id,
    'Teclado mecánico',
    'Teclado con switches rojos',
    'https://example.com/keyboard.png',
    1200000,
    'COP',
    10,
    0,
    createdAt,
    createdAt,
  );

describe('ListProductsUseCase', () => {
  const findAll: jest.MockedFunction<ProductRepository['findAll']> = jest.fn();
  const useCase = new ListProductsUseCase({ findAll, findById: jest.fn() });

  beforeEach(() => findAll.mockReset());

  describe('execute', () => {
    it('returns all the products of the catalog', async () => {
      const products = [buildProduct('p-001'), buildProduct('p-002')];
      findAll.mockResolvedValue(products);

      await expect(useCase.execute()).resolves.toEqual(products);
      expect(findAll).toHaveBeenCalledTimes(1);
    });

    it('returns an empty list when the catalog is empty', async () => {
      findAll.mockResolvedValue([]);

      await expect(useCase.execute()).resolves.toEqual([]);
    });
  });
});
