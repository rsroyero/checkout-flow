import { createSlice } from '@reduxjs/toolkit';
import { createAppAsyncThunk } from '../../app/create-app-async-thunk';
import type { Fees, Product } from '../../services/api-client';

export type CatalogState = {
  products: Product[];
  fees: Fees | null;
  status: 'idle' | 'loading' | 'ready' | 'failed';
};

const initialState: CatalogState = { products: [], fees: null, status: 'idle' };

export const loadCatalog = createAppAsyncThunk(
  'catalog/load',
  async (_: void, { extra }) => {
    const [products, fees] = await Promise.all([
      extra.api.getProducts(),
      extra.api.getFees(),
    ]);
    return { products, fees };
  },
);

export const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadCatalog.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(loadCatalog.fulfilled, (state, { payload }) => {
        state.products = payload.products;
        state.fees = payload.fees;
        state.status = 'ready';
      })
      .addCase(loadCatalog.rejected, (state) => {
        state.status = 'failed';
      });
  },
  selectors: {
    selectProducts: (state) => state.products,
    selectFees: (state) => state.fees,
    selectCatalogStatus: (state) => state.status,
  },
});

export const { selectProducts, selectFees, selectCatalogStatus } =
  catalogSlice.selectors;
