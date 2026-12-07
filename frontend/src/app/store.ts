import { combineSlices, configureStore } from '@reduxjs/toolkit';

export const rootReducer = combineSlices();

export const makeStore = () => configureStore({ reducer: rootReducer });

export type RootState = ReturnType<typeof rootReducer>;
export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];
