import { Product } from '../../../../domain/entities/product';
import { ProductNotFoundError } from '../../../../domain/errors/product-not-found.error';
import { ProductRepository } from '../../../../domain/ports/product.repository';

export class InMemoryProductRepository implements ProductRepository {
  private readonly products: Map<string, Product>;

  constructor(products: Product[]) {
    this.products = new Map(products.map((product) => [product.id, product]));
  }

  findAll(): Promise<Product[]> {
    return Promise.resolve([...this.products.values()]);
  }

  findById(id: string): Promise<Product | null> {
    return Promise.resolve(this.products.get(id) ?? null);
  }

  get(id: string): Product {
    const product = this.products.get(id);
    if (!product) {
      throw new ProductNotFoundError(id);
    }
    return product;
  }

  replace(product: Product): void {
    this.products.set(product.id, product);
  }
}
