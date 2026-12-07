import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { keyboard } from '../../test-utils/fixtures';
import { readyCatalog, renderWithStore } from '../../test-utils/render';
import { CatalogPage } from './CatalogPage';

describe('CatalogPage', () => {
  it('shows each product with its price and the units in stock', () => {
    renderWithStore(<CatalogPage onBuy={jest.fn()} />, {
      catalog: readyCatalog,
    });

    const card = screen.getByRole('article', { name: 'Teclado mecánico' });
    expect(card).toHaveTextContent('Teclado 75 % con switches rojos.');
    expect(card).toHaveTextContent(/189\.900/);
    expect(card).toHaveTextContent('10 unidades disponibles');
    expect(
      screen.getByRole('article', { name: 'Mouse inalámbrico' }),
    ).toHaveTextContent('Agotado');
  });

  it('buys the chosen quantity, never more than the stock', async () => {
    const onBuy = jest.fn();
    renderWithStore(<CatalogPage onBuy={onBuy} />, {
      catalog: {
        ...readyCatalog,
        products: [{ ...keyboard, availableStock: 2 }],
      },
    });
    const add = screen.getByRole('button', { name: 'Agregar una unidad' });

    await userEvent.click(add);
    expect(add).toBeDisabled();
    expect(screen.getByText('2 unidades disponibles')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Pagar con tarjeta de crédito' }),
    );

    expect(onBuy).toHaveBeenCalledWith(keyboard.id, 2);
  });

  it('lets the quantity go down but not below one', async () => {
    renderWithStore(<CatalogPage onBuy={jest.fn()} />, {
      catalog: readyCatalog,
    });
    const remove = screen.getByRole('button', { name: 'Quitar una unidad' });
    expect(remove).toBeDisabled();

    await userEvent.click(
      screen.getByRole('button', { name: 'Agregar una unidad' }),
    );
    await userEvent.click(remove);

    expect(screen.getByRole('status')).toHaveTextContent('1');
  });

  it('uses the singular for the last unit', () => {
    renderWithStore(<CatalogPage onBuy={jest.fn()} />, {
      catalog: {
        ...readyCatalog,
        products: [{ ...keyboard, availableStock: 1 }],
      },
    });

    expect(screen.getByText('1 unidad disponible')).toBeInTheDocument();
  });

  it('shows a loading message while there are no products', () => {
    renderWithStore(<CatalogPage onBuy={jest.fn()} />);

    expect(screen.getByRole('status')).toHaveTextContent('Cargando productos…');
  });

  it('offers to retry when the catalog fails to load', async () => {
    const { services } = renderWithStore(<CatalogPage onBuy={jest.fn()} />, {
      catalog: { ...readyCatalog, products: [], status: 'failed' },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'No pudimos cargar los productos',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(services.api.getProducts).toHaveBeenCalled();
    expect(
      await screen.findByRole('article', { name: 'Teclado mecánico' }),
    ).toBeInTheDocument();
  });
});
