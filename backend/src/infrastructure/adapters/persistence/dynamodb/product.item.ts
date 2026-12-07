import { Product } from '../../../../domain/entities/product';

export type ProductItem = {
  productId: string;
  name: string;
  description: string;
  imageUrl: string;
  priceInCents: number;
  currency: string;
  availableStock: number;
  reservedStock: number;
  createdAt: string;
  updatedAt: string;
};

export const toProductItem = (product: Product): ProductItem => ({
  productId: product.id,
  name: product.name,
  description: product.description,
  imageUrl: product.imageUrl,
  priceInCents: product.priceInCents,
  currency: product.currency,
  availableStock: product.availableStock,
  reservedStock: product.reservedStock,
  createdAt: product.createdAt.toISOString(),
  updatedAt: product.updatedAt.toISOString(),
});

export const toProduct = (item: ProductItem): Product =>
  new Product(
    item.productId,
    item.name,
    item.description,
    item.imageUrl,
    item.priceInCents,
    item.currency,
    item.availableStock,
    item.reservedStock,
    new Date(item.createdAt),
    new Date(item.updatedAt),
  );
