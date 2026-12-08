import '@fontsource-variable/ibm-plex-sans/wght.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import './index.css';
import App from './App.tsx';
import {
  CHECKOUT_STORAGE_KEY,
  persistCheckout,
  restoreCheckout,
} from './app/checkout-persistence.ts';
import { makeStore } from './app/store.ts';
import type { CheckoutState } from './features/checkout/checkout.slice.ts';
import { createApiClient } from './services/api-client.ts';
import { createCardTokenizer } from './services/card-tokenizer.ts';
import { createJsonStorage } from './services/json-storage.ts';
import { delay } from './services/services.ts';

const checkoutStorage = createJsonStorage<CheckoutState>(
  CHECKOUT_STORAGE_KEY,
  localStorage,
);

const store = makeStore(
  {
    api: createApiClient(import.meta.env.VITE_API_URL),
    cardTokenizer: createCardTokenizer(
      import.meta.env.VITE_PAYMENT_GATEWAY_URL,
      import.meta.env.VITE_PAYMENT_GATEWAY_PUBLIC_KEY,
    ),
    delay,
  },
  { checkout: restoreCheckout(checkoutStorage.load()) },
  import.meta.env.DEV,
);
persistCheckout(store, checkoutStorage);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);
