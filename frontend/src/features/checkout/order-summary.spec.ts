import { makeStore } from '../../app/store';
import { fakeServices, fees, keyboard } from '../../test-utils/fixtures';
import { checkoutAt, readyCatalog } from '../../test-utils/render';
import { selectOrderSummary } from './order-summary';

describe('selectOrderSummary', () => {
  it('adds the product amount, the base fee and the delivery fee', () => {
    const store = makeStore(fakeServices(), {
      catalog: readyCatalog,
      checkout: checkoutAt({ quantity: 2 }),
    });

    expect(selectOrderSummary(store.getState())).toEqual({
      product: keyboard,
      quantity: 2,
      productAmountInCents: 37_980_000,
      baseFeeInCents: fees.baseFeeInCents,
      deliveryFeeInCents: fees.deliveryFeeInCents,
      totalAmountInCents: 39_280_000,
    });
  });

  it('is null while the catalog is not loaded', () => {
    const store = makeStore(fakeServices(), { checkout: checkoutAt({}) });

    expect(selectOrderSummary(store.getState())).toBeNull();
  });
});
