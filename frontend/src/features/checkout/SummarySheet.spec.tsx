import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { customer, delivery, tokenizedCard } from '../../test-utils/fixtures';
import {
  checkoutAt,
  readyCatalog,
  renderWithStore,
} from '../../test-utils/render';
import { SummarySheet } from './SummarySheet';

const summary = checkoutAt({
  step: 'summary',
  customer,
  delivery,
  card: tokenizedCard,
});

describe('SummarySheet', () => {
  it('shows the product amount, the fees, the total, the card and the address', () => {
    renderWithStore(<SummarySheet />, {
      catalog: readyCatalog,
      checkout: summary,
    });

    const sheet = screen.getByRole('dialog', { name: 'Resumen del pago' });
    expect(sheet).toHaveTextContent(/Teclado mecánico × 2\s*\$\s*379\.800/);
    expect(sheet).toHaveTextContent(/Tarifa base\s*\$\s*3\.000/);
    expect(sheet).toHaveTextContent(/Envío\s*\$\s*10\.000/);
    expect(sheet).toHaveTextContent(/Total\s*\$\s*392\.800/);
    expect(sheet).toHaveTextContent('Pagas con Visa •••• 4242');
    expect(sheet).toHaveTextContent(
      'Entrega en Calle 10 # 20-30, Medellín, Antioquia',
    );
  });

  it('pays the order', async () => {
    const { store, services } = renderWithStore(<SummarySheet />, {
      catalog: readyCatalog,
      checkout: summary,
    });

    await userEvent.click(
      screen.getByRole('button', { name: /Pagar \$\s*392\.800/ }),
    );

    expect(services.api.createTransaction).toHaveBeenCalled();
    expect(store.getState().checkout.step).toBe('result');
  });

  it('shows the processing state while the payment is confirmed', () => {
    renderWithStore(<SummarySheet />, {
      catalog: readyCatalog,
      checkout: { ...summary, step: 'processing' },
    });

    expect(
      screen.getByRole('dialog', { name: 'Procesando tu pago' }),
    ).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the error of the last attempt', () => {
    renderWithStore(<SummarySheet />, {
      catalog: readyCatalog,
      checkout: { ...summary, error: 'Ya no quedan suficientes unidades.' },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ya no quedan suficientes unidades.',
    );
  });

  it('goes back to edit the data', async () => {
    const { store } = renderWithStore(<SummarySheet />, {
      catalog: readyCatalog,
      checkout: summary,
    });

    await userEvent.click(screen.getByRole('button', { name: 'Editar datos' }));

    expect(store.getState().checkout.step).toBe('details');
  });

  it('cancels the purchase', async () => {
    const { store } = renderWithStore(<SummarySheet />, {
      catalog: readyCatalog,
      checkout: summary,
    });

    await userEvent.click(
      screen.getByRole('button', { name: 'Cancelar compra' }),
    );

    expect(store.getState().checkout.step).toBe('product');
  });

  it('waits for the catalog before allowing the payment', () => {
    renderWithStore(<SummarySheet />, {
      checkout: { ...summary, card: null, delivery: null },
    });

    expect(screen.getByText('Cargando el resumen…')).toBeInTheDocument();
    expect(screen.getByText('Pagas con Tarjeta •••• ----')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pagar' })).toBeDisabled();
  });
});
