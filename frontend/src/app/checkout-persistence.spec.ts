import {
  checkoutStarted,
  initialCheckoutState,
} from '../features/checkout/checkout.slice';
import { fakeServices, keyboard } from '../test-utils/fixtures';
import { persistCheckout, restoreCheckout } from './checkout-persistence';
import { makeStore } from './store';

describe('checkout persistence', () => {
  it('saves the checkout every time it changes', () => {
    const store = makeStore(fakeServices());
    const storage = { load: jest.fn(), save: jest.fn() };
    persistCheckout(store, storage);

    store.dispatch(checkoutStarted({ productId: keyboard.id, quantity: 2 }));

    expect(storage.save).toHaveBeenCalledWith(
      expect.objectContaining({
        step: 'details',
        productId: keyboard.id,
        quantity: 2,
      }),
    );
  });

  it('does not save when another slice changes', () => {
    const store = makeStore(fakeServices());
    const storage = { load: jest.fn(), save: jest.fn() };
    persistCheckout(store, storage);

    store.dispatch({ type: 'catalog/load/pending' });

    expect(storage.save).not.toHaveBeenCalled();
  });

  it('restores the saved progress without a request in flight', () => {
    const restored = restoreCheckout({
      ...initialCheckoutState,
      step: 'summary',
      submitting: true,
    });

    expect(restored).toEqual({ ...initialCheckoutState, step: 'summary' });
  });

  it('starts from the product page when nothing was saved', () => {
    expect(restoreCheckout(null)).toBe(initialCheckoutState);
  });
});
