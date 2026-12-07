import {
  initialCheckoutState,
  type CheckoutState,
} from '../features/checkout/checkout.slice';
import type { JsonStorage } from '../services/json-storage';
import type { AppStore } from './store';

export const CHECKOUT_STORAGE_KEY = 'checkout-flow:checkout';

export const restoreCheckout = (saved: CheckoutState | null): CheckoutState =>
  saved
    ? { ...initialCheckoutState, ...saved, submitting: false }
    : initialCheckoutState;

/** Saves the checkout progress after every change, so a refresh resumes it. Card data never reaches the store: only its token, brand and last four digits. */
export const persistCheckout = (
  store: AppStore,
  storage: JsonStorage<CheckoutState>,
): (() => void) => {
  let saved = store.getState().checkout;
  return store.subscribe(() => {
    const { checkout } = store.getState();
    if (checkout !== saved) {
      saved = checkout;
      storage.save(checkout);
    }
  });
};
