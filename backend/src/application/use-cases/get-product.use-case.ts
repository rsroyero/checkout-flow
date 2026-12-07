import { Product } from '../../domain/entities/product';
import { ProductNotFoundError } from '../../domain/errors/product-not-found.error';
import { ProductRepository } from '../../domain/ports/product.repository';

export class GetProductUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  async execute(productId: string): Promise<Product> {
    const product = await this.productRepository.findById(productId);
    if (!product) {
      throw new ProductNotFoundError(productId);
    }
    return product;
  }
}
