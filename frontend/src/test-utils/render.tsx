import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { makeStore, type RootState } from '../app/store';
import {
  initialCheckoutState,
  type CheckoutState,
} from '../features/checkout/checkout.slice';
import { fakeServices, fees, keyboard, mouse } from './fixtures';

export const readyCatalog: RootState['catalog'] = {
  products: [keyboard, mouse],
  fees,
  status: 'ready',
};

export const checkoutAt = (changes: Partial<CheckoutState>): CheckoutState => ({
  ...initialCheckoutState,
  productId: keyboard.id,
  quantity: 2,
  ...changes,
});

export const renderWithStore = (
  ui: ReactElement,
  preloadedState: Partial<RootState> = {},
  services = fakeServices(),
) => {
  const store = makeStore(services, preloadedState);
  return {
    store,
    services,
    ...render(<Provider store={store}>{ui}</Provider>),
  };
};
