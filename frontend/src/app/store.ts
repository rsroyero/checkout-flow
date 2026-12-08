import { combineSlices, configureStore } from '@reduxjs/toolkit';
import { catalogSlice } from '../features/catalog/catalog.slice';
import { checkoutSlice } from '../features/checkout/checkout.slice';
import type { Services } from '../services/services';

export const rootReducer = combineSlices(catalogSlice, checkoutSlice);

export type RootState = ReturnType<typeof rootReducer>;

export const makeStore = (
  services: Services,
  preloadedState?: Partial<RootState>,
  devTools = false,
) =>
  configureStore({
    reducer: rootReducer,
    preloadedState,
    devTools,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: services } }),
  });

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];
