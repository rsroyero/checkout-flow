import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { useAppDispatch, useAppSelector } from './hooks';
import { makeStore } from './store';
import { fakeServices } from '../test-utils/fixtures';

describe('typed hooks', () => {
  const store = makeStore(fakeServices());
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );

  it('useAppDispatch returns the dispatch of the store', () => {
    const { result } = renderHook(() => useAppDispatch(), { wrapper });

    expect(result.current).toBe(store.dispatch);
  });

  it('useAppSelector reads the state of the store', () => {
    const { result } = renderHook(() => useAppSelector((state) => state), {
      wrapper,
    });

    expect(result.current).toBe(store.getState());
  });
});
