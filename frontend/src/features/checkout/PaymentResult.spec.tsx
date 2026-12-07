import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeServices, transaction } from '../../test-utils/fixtures';
import { checkoutAt, renderWithStore } from '../../test-utils/render';
import type { Transaction } from '../../services/api-client';
import { PaymentResult } from './PaymentResult';

const renderResult = (
  result: Transaction | null,
  onBackToStore = jest.fn(),
  services = fakeServices(),
) =>
  renderWithStore(
    <PaymentResult onBackToStore={onBackToStore} />,
    { checkout: checkoutAt({ step: 'result', transaction: result }) },
    services,
  );

describe('PaymentResult', () => {
  it('confirms an approved payment with the total, the card and the delivery', () => {
    renderResult(transaction('APPROVED'));

    expect(
      screen.getByRole('heading', { name: 'Pago aprobado' }),
    ).toHaveFocus();
    expect(screen.getByText(/392\.800/)).toBeInTheDocument();
    expect(screen.getByText('Visa •••• 4242')).toBeInTheDocument();
    expect(screen.getByText('Calle 10 # 20-30, Medellín')).toBeInTheDocument();
    expect(screen.getByText('t-001')).toBeInTheDocument();
  });

  it('explains a declined payment with the reason from the provider', () => {
    renderResult(transaction('DECLINED', 'Fondos insuficientes'));

    expect(
      screen.getByRole('heading', { name: 'Pago rechazado' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Motivo: Fondos insuficientes'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Entrega')).not.toBeInTheDocument();
  });

  it('treats a missing transaction as an error', () => {
    renderResult(null);

    expect(
      screen.getByRole('heading', { name: 'No pudimos completar el pago' }),
    ).toBeInTheDocument();
  });

  it('lets the customer ask again while the payment is pending', async () => {
    const { services, store } = renderResult(transaction('PENDING'));

    await userEvent.click(
      screen.getByRole('button', { name: 'Consultar de nuevo' }),
    );

    expect(services.api.getTransaction).toHaveBeenCalledWith('t-001');
    expect(store.getState().checkout.transaction?.status).toBe('APPROVED');
  });

  it('goes back to the store', async () => {
    const onBackToStore = jest.fn();
    renderResult(transaction('APPROVED'), onBackToStore);

    await userEvent.click(
      screen.getByRole('button', { name: 'Volver a la tienda' }),
    );

    expect(onBackToStore).toHaveBeenCalled();
  });
});
