import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import {
  customer,
  delivery,
  fakeServices,
  tokenizedCard,
  transaction,
} from './test-utils/fixtures';
import { checkoutAt, renderWithStore } from './test-utils/render';

describe('App', () => {
  it('loads the catalog and opens the payment form for the chosen product', async () => {
    renderWithStore(<App />);

    expect(screen.getByText("Raul's Technology Shop")).toBeInTheDocument();
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Pagar con tarjeta de crédito',
      }),
    );

    expect(
      screen.getByRole('dialog', { name: 'Pago con tarjeta' }),
    ).toBeInTheDocument();
  });

  it('shows the summary over the catalog', async () => {
    renderWithStore(<App />, {
      checkout: checkoutAt({
        step: 'summary',
        customer,
        delivery,
        card: tokenizedCard,
      }),
    });

    expect(
      await screen.findByRole('dialog', { name: 'Resumen del pago' }),
    ).toBeInTheDocument();
  });

  it('resumes a payment in progress after a refresh and shows its result', async () => {
    const services = fakeServices();
    renderWithStore(
      <App />,
      {
        checkout: checkoutAt({
          step: 'processing',
          transaction: transaction('PENDING'),
        }),
      },
      services,
    );

    expect(
      await screen.findByRole('heading', { name: 'Pago aprobado' }),
    ).toBeInTheDocument();
    expect(services.api.getTransaction).toHaveBeenCalledWith('t-001');
  });

  it('returns to the store with the stock reloaded after the result', async () => {
    const { services, store } = renderWithStore(<App />, {
      checkout: checkoutAt({
        step: 'result',
        transaction: transaction('APPROVED'),
      }),
    });

    await userEvent.click(
      screen.getByRole('button', { name: 'Volver a la tienda' }),
    );

    expect(store.getState().checkout.step).toBe('product');
    expect(services.api.getProducts).toHaveBeenCalledTimes(2);
    expect(
      await screen.findByRole('article', { name: 'Teclado mecánico' }),
    ).toBeInTheDocument();
  });
});
