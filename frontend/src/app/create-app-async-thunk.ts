import { createAsyncThunk } from '@reduxjs/toolkit';
import type { Services } from '../services/services';
import type { RootState } from './store';

export const createAppAsyncThunk = createAsyncThunk.withTypes<{
  state: RootState;
  extra: Services;
  rejectValue: string;
}>();
