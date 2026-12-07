import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { createAppAsyncThunk } from '../../app/create-app-async-thunk';
import {
  ApiError,
  type CustomerData,
  type DeliveryData,
  type Transaction,
} from '../../services/api-client';
import {
  CardTokenizationError,
  type CardInput,
  type TokenizedCard,
} from '../../services/card-tokenizer';

export type CheckoutStep =
  'product' | 'details' | 'summary' | 'processing' | 'result';

export type CheckoutState = {
  step: CheckoutStep;
  productId: string | null;
  quantity: number;
  customer: CustomerData | null;
  delivery: DeliveryData | null;
  card: TokenizedCard | null;
  transaction: Transaction | null;
  submitting: boolean;
  error: string | null;
};

export type PaymentDetails = {
  card: CardInput;
  customer: CustomerData;
  delivery: DeliveryData;
};

export const POLL_INTERVAL_MS = 2000;
export const MAX_POLLS = 15;

export const initialCheckoutState: CheckoutState = {
  step: 'product',
  productId: null,
  quantity: 1,
  customer: null,
  delivery: null,
  card: null,
  transaction: null,
  submitting: false,
  error: null,
};

const PAYMENT_ERROR_MESSAGES: Record<number, string> = {
  400: 'Revisa tus datos: el pedido tiene información inválida.',
  404: 'Este producto ya no está disponible.',
  409: 'Ya no quedan suficientes unidades. Vuelve a la tienda y ajusta la cantidad.',
};
const GENERIC_PAYMENT_ERROR =
  'No pudimos procesar el pago. Revisa tu conexión e inténtalo de nuevo.';
export const INTERRUPTED_PAYMENT_ERROR =
  'El pago se interrumpió antes de confirmarse. Revisa tus datos e inténtalo de nuevo.';

const paymentErrorMessage = (error: unknown): string =>
  error instanceof ApiError
    ? (PAYMENT_ERROR_MESSAGES[error.status] ?? GENERIC_PAYMENT_ERROR)
    : GENERIC_PAYMENT_ERROR;

export const submitPaymentDetails = createAppAsyncThunk(
  'checkout/submitPaymentDetails',
  async (details: PaymentDetails, { extra, rejectWithValue }) => {
    try {
      const card = await extra.cardTokenizer.tokenize(details.card);
      return { card, customer: details.customer, delivery: details.delivery };
    } catch (error) {
      return rejectWithValue(
        error instanceof CardTokenizationError
          ? error.message
          : GENERIC_PAYMENT_ERROR,
      );
    }
  },
);

export const trackTransaction = createAppAsyncThunk(
  'checkout/trackTransaction',
  async (_: void, { getState, dispatch, extra }) => {
    let transaction = getState().checkout.transaction;
    for (
      let poll = 0;
      transaction?.status === 'PENDING' && poll < MAX_POLLS;
      poll++
    ) {
      await extra.delay(POLL_INTERVAL_MS);
      transaction = await extra.api.getTransaction(transaction.id);
      dispatch(transactionUpdated(transaction));
    }
  },
);

export const payOrder = createAppAsyncThunk(
  'checkout/payOrder',
  async (_: void, { getState, dispatch, extra, rejectWithValue }) => {
    const { productId, quantity, card, customer, delivery } =
      getState().checkout;
    if (!productId || !card || !customer || !delivery) {
      return rejectWithValue(INTERRUPTED_PAYMENT_ERROR);
    }
    try {
      const transaction = await extra.api.createTransaction({
        productId,
        quantity,
        cardToken: card.token,
        customer,
        delivery,
      });
      dispatch(transactionUpdated(transaction));
    } catch (error) {
      return rejectWithValue(paymentErrorMessage(error));
    }
    await dispatch(trackTransaction());
  },
);

export const resumeCheckout = createAppAsyncThunk(
  'checkout/resume',
  async (_: void, { getState, dispatch }) => {
    const { step, transaction } = getState().checkout;
    if (step !== 'processing') {
      return;
    }
    if (transaction) {
      await dispatch(trackTransaction());
    } else {
      dispatch(paymentInterrupted());
    }
  },
);

export const checkoutSlice = createSlice({
  name: 'checkout',
  initialState: initialCheckoutState,
  reducers: {
    checkoutStarted: (
      _,
      { payload }: PayloadAction<{ productId: string; quantity: number }>,
    ) => ({
      ...initialCheckoutState,
      step: 'details',
      productId: payload.productId,
      quantity: payload.quantity,
    }),
    detailsEditRequested: (state) => {
      state.step = 'details';
      state.card = null;
      state.error = null;
    },
    paymentInterrupted: (state) => {
      state.step = 'summary';
      state.error = INTERRUPTED_PAYMENT_ERROR;
    },
    checkoutReset: () => initialCheckoutState,
    transactionUpdated: (state, { payload }: PayloadAction<Transaction>) => {
      state.transaction = payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(submitPaymentDetails.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(submitPaymentDetails.fulfilled, (state, { payload }) => {
        state.submitting = false;
        state.card = payload.card;
        state.customer = payload.customer;
        state.delivery = payload.delivery;
        state.step = 'summary';
      })
      .addCase(submitPaymentDetails.rejected, (state, { payload }) => {
        state.submitting = false;
        state.error = payload ?? GENERIC_PAYMENT_ERROR;
      })
      .addCase(payOrder.pending, (state) => {
        state.step = 'processing';
        state.error = null;
      })
      .addCase(payOrder.rejected, (state, { payload }) => {
        state.step = 'summary';
        state.error = payload ?? GENERIC_PAYMENT_ERROR;
      })
      .addCase(trackTransaction.pending, (state) => {
        state.step = 'processing';
      })
      .addCase(trackTransaction.fulfilled, (state) => {
        state.step = 'result';
        state.card = null;
      })
      .addCase(trackTransaction.rejected, (state) => {
        state.step = 'result';
        state.card = null;
      });
  },
  selectors: {
    selectCheckout: (state) => state,
  },
});

export const {
  checkoutStarted,
  detailsEditRequested,
  paymentInterrupted,
  checkoutReset,
  transactionUpdated,
} = checkoutSlice.actions;

export const { selectCheckout } = checkoutSlice.selectors;
