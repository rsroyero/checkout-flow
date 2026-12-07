import { makeStore } from './store';
import { fakeServices } from '../test-utils/fixtures';

describe('makeStore', () => {
  it('starts with an empty catalog and the checkout on the product page', () => {
    const state = makeStore(fakeServices()).getState();

    expect(state.catalog.status).toBe('idle');
    expect(state.checkout.step).toBe('product');
  });

  it('creates an independent store on each call', () => {
    expect(makeStore(fakeServices())).not.toBe(makeStore(fakeServices()));
  });
});
