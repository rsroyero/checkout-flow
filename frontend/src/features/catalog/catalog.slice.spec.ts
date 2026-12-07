import { makeStore } from '../../app/store';
import { fakeServices, fees, keyboard, mouse } from '../../test-utils/fixtures';
import {
  loadCatalog,
  selectCatalogStatus,
  selectFees,
  selectProducts,
} from './catalog.slice';

describe('catalog slice', () => {
  it('loads the products and the fees', async () => {
    const store = makeStore(fakeServices());

    const loading = store.dispatch(loadCatalog());
    expect(selectCatalogStatus(store.getState())).toBe('loading');
    await loading;

    expect(selectProducts(store.getState())).toEqual([keyboard, mouse]);
    expect(selectFees(store.getState())).toEqual(fees);
    expect(selectCatalogStatus(store.getState())).toBe('ready');
  });

  it('marks the catalog as failed when the backend does not answer', async () => {
    const services = fakeServices();
    services.api.getProducts.mockRejectedValue(new Error('offline'));
    const store = makeStore(services);

    await store.dispatch(loadCatalog());

    expect(selectCatalogStatus(store.getState())).toBe('failed');
  });
});
