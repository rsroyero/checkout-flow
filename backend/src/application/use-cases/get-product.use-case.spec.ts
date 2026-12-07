import { Product } from '../../domain/entities/product';
import { ProductNotFoundError } from '../../domain/errors/product-not-found.error';
import { ProductRepository } from '../../domain/ports/product.repository';
import { GetProductUseCase } from './get-product.use-case';

const createdAt = new Date('2026-12-06T15:00:00Z');

const product = new Product(
  'p-001',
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

describe('GetProductUseCase', () => {
  const findById: jest.MockedFunction<ProductRepository['findById']> =
    jest.fn();
  const useCase = new GetProductUseCase({ findAll: jest.fn(), findById });

  beforeEach(() => findById.mockReset());

  describe('execute', () => {
    it('returns the product with that id', async () => {
      findById.mockResolvedValue(product);

      await expect(useCase.execute('p-001')).resolves.toBe(product);
      expect(findById).toHaveBeenCalledWith('p-001');
    });

    it('fails when the product does not exist', async () => {
      findById.mockResolvedValue(null);

      await expect(useCase.execute('p-999')).rejects.toThrow(
        new ProductNotFoundError('p-999'),
      );
    });
  });
});
