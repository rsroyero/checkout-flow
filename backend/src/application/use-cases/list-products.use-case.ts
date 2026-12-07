import { Product } from '../../domain/entities/product';
import { ProductRepository } from '../../domain/ports/product.repository';

export class ListProductsUseCase {
  constructor(private readonly productRepository: ProductRepository) {}

  execute(): Promise<Product[]> {
    return this.productRepository.findAll();
  }
}
