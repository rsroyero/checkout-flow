import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { Product } from '../../services/api-client';

export type OrderSummary = {
  product: Product;
  quantity: number;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalAmountInCents: number;
};

export const selectOrderSummary = createSelector(
  [
    (state: RootState) => state.catalog.products,
    (state: RootState) => state.catalog.fees,
    (state: RootState) => state.checkout.productId,
    (state: RootState) => state.checkout.quantity,
  ],
  (products, fees, productId, quantity): OrderSummary | null => {
    const product = products.find(({ id }) => id === productId);
    if (!product || !fees) {
      return null;
    }
    const productAmountInCents = product.priceInCents * quantity;
    return {
      product,
      quantity,
      productAmountInCents,
      baseFeeInCents: fees.baseFeeInCents,
      deliveryFeeInCents: fees.deliveryFeeInCents,
      totalAmountInCents:
        productAmountInCents + fees.baseFeeInCents + fees.deliveryFeeInCents,
    };
  },
);
