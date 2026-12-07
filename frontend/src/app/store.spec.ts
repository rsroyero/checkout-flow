import { makeStore } from './store';

describe('makeStore', () => {
  it('creates a store with an empty state', () => {
    expect(makeStore().getState()).toEqual({});
  });

  it('creates an independent store on each call', () => {
    expect(makeStore()).not.toBe(makeStore());
  });
});
