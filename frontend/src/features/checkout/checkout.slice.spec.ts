import { makeStore } from '../../app/store';
import { ApiError } from '../../services/api-client';
import { CardTokenizationError } from '../../services/card-tokenizer';
import {
  customer,
  delivery,
  fakeServices,
  keyboard,
  tokenizedCard,
  transaction,
} from '../../test-utils/fixtures';
import { checkoutAt } from '../../test-utils/render';
import {
  checkoutReset,
  checkoutStarted,
  detailsEditRequested,
  INTERRUPTED_PAYMENT_ERROR,
  initialCheckoutState,
  MAX_POLLS,
  payOrder,
  POLL_INTERVAL_MS,
  resumeCheckout,
  submitPaymentDetails,
  trackTransaction,
  type CheckoutState,
} from './checkout.slice';

const cardInput = {
  number: '4242424242424242',
  cvc: '123',
  expMonth: '12',
  expYear: '29',
  cardHolder: 'Ana Gomez',
};

const readyToPay = checkoutAt({
  step: 'summary',
  customer,
  delivery,
  card: tokenizedCard,
});

const storeWith = (checkout: CheckoutState, services = fakeServices()) => ({
  services,
  store: makeStore(services, { checkout }),
});

describe('checkout slice', () => {
  describe('navigation', () => {
    it('opens the details step for the chosen product and quantity', () => {
      const { store } = storeWith(
        checkoutAt({ error: 'old', card: tokenizedCard }),
      );

      store.dispatch(checkoutStarted({ productId: keyboard.id, quantity: 3 }));

      expect(store.getState().checkout).toEqual({
        ...initialCheckoutState,
        step: 'details',
        productId: keyboard.id,
        quantity: 3,
      });
    });

    it('goes back to the details and forgets the card token', () => {
      const { store } = storeWith({ ...readyToPay, error: 'Rechazada' });

      store.dispatch(detailsEditRequested());

      expect(store.getState().checkout).toMatchObject({
        step: 'details',
        card: null,
        error: null,
        customer,
      });
    });

    it('resets everything, including personal data', () => {
      const { store } = storeWith(readyToPay);

      store.dispatch(checkoutReset());

      expect(store.getState().checkout).toEqual(initialCheckoutState);
    });
  });

  describe('submitPaymentDetails', () => {
    it('tokenizes the card and moves to the summary keeping only the token', async () => {
      const { store, services } = storeWith(checkoutAt({ step: 'details' }));

      const submitting = store.dispatch(
        submitPaymentDetails({ card: cardInput, customer, delivery }),
      );
      expect(store.getState().checkout.submitting).toBe(true);
      await submitting;

      expect(services.cardTokenizer.tokenize).toHaveBeenCalledWith(cardInput);
      expect(store.getState().checkout).toMatchObject({
        step: 'summary',
        submitting: false,
        card: tokenizedCard,
        customer,
        delivery,
      });
      expect(JSON.stringify(store.getState())).not.toContain(cardInput.number);
      expect(JSON.stringify(store.getState())).not.toContain('"cvc"');
    });

    it.each([
      [
        new CardTokenizationError(),
        'La pasarela de pagos no aceptó los datos de la tarjeta.',
      ],
      [
        new Error('offline'),
        'No pudimos procesar el pago. Revisa tu conexión e inténtalo de nuevo.',
      ],
    ])(
      'stays on the details with a message when tokenizing fails with %p',
      async (error, message) => {
        const services = fakeServices();
        services.cardTokenizer.tokenize.mockRejectedValue(error);
        const { store } = storeWith(checkoutAt({ step: 'details' }), services);

        await store.dispatch(
          submitPaymentDetails({ card: cardInput, customer, delivery }),
        );

        expect(store.getState().checkout).toMatchObject({
          step: 'details',
          submitting: false,
          error: message,
        });
      },
    );
  });

  describe('payOrder', () => {
    it('creates the transaction, waits for the result and shows it', async () => {
      const { store, services } = storeWith(readyToPay);

      const paying = store.dispatch(payOrder());
      expect(store.getState().checkout.step).toBe('processing');
      await paying;

      expect(services.api.createTransaction).toHaveBeenCalledWith({
        productId: keyboard.id,
        quantity: 2,
        cardToken: 'tok_test_1',
        customer,
        delivery,
      });
      expect(services.delay).toHaveBeenCalledWith(POLL_INTERVAL_MS);
      expect(services.api.getTransaction).toHaveBeenCalledWith('t-001');
      expect(store.getState().checkout).toMatchObject({
        step: 'result',
        card: null,
        transaction: transaction('APPROVED'),
      });
    });

    it('shows the result right away when the payment is already final', async () => {
      const services = fakeServices();
      services.api.createTransaction.mockResolvedValue(
        transaction('DECLINED', 'Fondos insuficientes'),
      );
      const { store } = storeWith(readyToPay, services);

      await store.dispatch(payOrder());

      expect(services.api.getTransaction).not.toHaveBeenCalled();
      expect(store.getState().checkout.transaction?.status).toBe('DECLINED');
      expect(store.getState().checkout.step).toBe('result');
    });

    it.each([
      [
        new ApiError(409, 'stock'),
        'Ya no quedan suficientes unidades. Vuelve a la tienda y ajusta la cantidad.',
      ],
      [
        new ApiError(400, 'invalid'),
        'Revisa tus datos: el pedido tiene información inválida.',
      ],
      [new ApiError(404, 'missing'), 'Este producto ya no está disponible.'],
      [
        new ApiError(502, 'gateway'),
        'No pudimos procesar el pago. Revisa tu conexión e inténtalo de nuevo.',
      ],
      [
        new TypeError('Failed to fetch'),
        'No pudimos procesar el pago. Revisa tu conexión e inténtalo de nuevo.',
      ],
    ])(
      'returns to the summary with a message when the backend fails with %p',
      async (error, message) => {
        const services = fakeServices();
        services.api.createTransaction.mockRejectedValue(error);
        const { store } = storeWith(readyToPay, services);

        await store.dispatch(payOrder());

        expect(store.getState().checkout).toMatchObject({
          step: 'summary',
          error: message,
        });
      },
    );

    it('refuses to pay without the card or the delivery data', async () => {
      const { store, services } = storeWith(checkoutAt({ step: 'summary' }));

      await store.dispatch(payOrder());

      expect(services.api.createTransaction).not.toHaveBeenCalled();
      expect(store.getState().checkout.error).toBe(INTERRUPTED_PAYMENT_ERROR);
    });
  });

  describe('trackTransaction', () => {
    it('stops asking after the maximum number of polls and shows the pending result', async () => {
      const services = fakeServices();
      services.api.getTransaction.mockResolvedValue(transaction('PENDING'));
      const { store } = storeWith(
        checkoutAt({ step: 'processing', transaction: transaction('PENDING') }),
        services,
      );

      await store.dispatch(trackTransaction());

      expect(services.api.getTransaction).toHaveBeenCalledTimes(MAX_POLLS);
      expect(store.getState().checkout).toMatchObject({
        step: 'result',
        transaction: { status: 'PENDING' },
      });
    });

    it('shows the last known result when the backend stops answering', async () => {
      const services = fakeServices();
      services.api.getTransaction.mockRejectedValue(new Error('offline'));
      const { store } = storeWith(
        checkoutAt({ step: 'processing', transaction: transaction('PENDING') }),
        services,
      );

      await store.dispatch(trackTransaction());

      expect(store.getState().checkout).toMatchObject({
        step: 'result',
        transaction: { status: 'PENDING' },
      });
    });
  });

  describe('resumeCheckout', () => {
    it('keeps tracking a payment that was in progress before the refresh', async () => {
      const { store, services } = storeWith(
        checkoutAt({ step: 'processing', transaction: transaction('PENDING') }),
      );

      await store.dispatch(resumeCheckout());

      expect(services.api.getTransaction).toHaveBeenCalledWith('t-001');
      expect(store.getState().checkout.step).toBe('result');
    });

    it('returns to the summary when the refresh happened before the transaction existed', async () => {
      const { store } = storeWith({ ...readyToPay, step: 'processing' });

      await store.dispatch(resumeCheckout());

      expect(store.getState().checkout).toMatchObject({
        step: 'summary',
        error: INTERRUPTED_PAYMENT_ERROR,
      });
    });

    it('does nothing in any other step', async () => {
      const { store, services } = storeWith(readyToPay);

      await store.dispatch(resumeCheckout());

      expect(store.getState().checkout).toEqual(readyToPay);
      expect(services.api.getTransaction).not.toHaveBeenCalled();
    });
  });
});
