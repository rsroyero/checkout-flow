import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CardTokenizationError } from '../../services/card-tokenizer';
import { customer, delivery, fakeServices } from '../../test-utils/fixtures';
import {
  checkoutAt,
  readyCatalog,
  renderWithStore,
} from '../../test-utils/render';
import { PaymentModal } from './PaymentModal';

const renderModal = (
  services = fakeServices(),
  checkout = checkoutAt({ step: 'details' }),
) =>
  renderWithStore(
    <PaymentModal />,
    { catalog: readyCatalog, checkout },
    services,
  );

const fillForm = async () => {
  const type = (label: string, value: string) =>
    userEvent.type(screen.getByLabelText(label), value);
  await type('Número de la tarjeta', '4242424242424242');
  await type('Vencimiento', '1229');
  await type('CVC', '1234');
  await type('Nombre en la tarjeta', 'Ana Gomez');
  await type('Nombre completo', 'Ana Gómez');
  await type('Correo', 'ana@example.com');
  await type('Celular', '3001234567');
  await type('Dirección', 'Calle 10 # 20-30');
  await type('Ciudad', 'Medellín');
  await type('Departamento', 'Antioquia');
};

describe('PaymentModal', () => {
  it('is a labelled dialog that starts on the card number', () => {
    renderModal();

    expect(
      screen.getByRole('dialog', { name: 'Pago con tarjeta' }),
    ).toHaveTextContent('Teclado mecánico × 2');
    expect(screen.getByLabelText('Número de la tarjeta')).toHaveFocus();
  });

  it('formats the card while typing and highlights the detected brand', async () => {
    renderModal();

    await userEvent.type(
      screen.getByLabelText('Número de la tarjeta'),
      '5555555555554444',
    );
    await userEvent.type(screen.getByLabelText('Vencimiento'), '0830');

    expect(screen.getByLabelText('Número de la tarjeta')).toHaveValue(
      '5555 5555 5555 4444',
    );
    expect(screen.getByLabelText('Vencimiento')).toHaveValue('08/30');
    expect(screen.getByRole('img', { name: 'Mastercard' })).not.toHaveClass(
      'card-logo--muted',
    );
    expect(screen.getByRole('img', { name: 'Visa' })).toHaveClass(
      'card-logo--muted',
    );
  });

  it('shows the errors on submit and clears them as the data is fixed', async () => {
    const { services } = renderModal();

    await userEvent.click(
      screen.getByRole('button', { name: 'Continuar al resumen' }),
    );

    expect(
      screen.getByLabelText('Número de la tarjeta'),
    ).toHaveAccessibleDescription('Usa una tarjeta Visa o Mastercard.');
    expect(services.cardTokenizer.tokenize).not.toHaveBeenCalled();

    await userEvent.type(
      screen.getByLabelText('Número de la tarjeta'),
      '4242424242424242',
    );
    expect(screen.getByLabelText('Número de la tarjeta')).not.toHaveAttribute(
      'aria-describedby',
    );
  });

  it('moves the focus to the first field with an error', async () => {
    renderModal();
    await userEvent.type(
      screen.getByLabelText('Número de la tarjeta'),
      '4242424242424242',
    );
    await userEvent.type(screen.getByLabelText('Vencimiento'), '1229');
    await userEvent.type(screen.getByLabelText('CVC'), '123');
    await userEvent.type(
      screen.getByLabelText('Nombre en la tarjeta'),
      'Ana Gomez',
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Continuar al resumen' }),
    );

    expect(screen.getByLabelText('Nombre completo')).toHaveFocus();
  });

  it('tokenizes the card and moves to the summary', async () => {
    const { store, services } = renderModal();

    await fillForm();
    await userEvent.click(
      screen.getByRole('button', { name: 'Continuar al resumen' }),
    );

    expect(services.cardTokenizer.tokenize).toHaveBeenCalledWith({
      number: '4242424242424242',
      cvc: '123',
      expMonth: '12',
      expYear: '29',
      cardHolder: 'Ana Gomez',
    });
    expect(store.getState().checkout).toMatchObject({
      step: 'summary',
      customer,
      delivery,
    });
  });

  it('shows the message of the payment provider when the card is rejected', async () => {
    const services = fakeServices();
    services.cardTokenizer.tokenize.mockRejectedValue(
      new CardTokenizationError(),
    );
    renderModal(services);

    await fillForm();
    await userEvent.click(
      screen.getByRole('button', { name: 'Continuar al resumen' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La pasarela de pagos no aceptó los datos de la tarjeta.',
    );
  });

  it('disables the button while the card is being validated', () => {
    renderModal(
      fakeServices(),
      checkoutAt({ step: 'details', submitting: true }),
    );

    expect(
      screen.getByRole('button', { name: 'Validando tarjeta…' }),
    ).toBeDisabled();
  });

  it('prefills the contact and delivery data but not the card', () => {
    renderModal(
      fakeServices(),
      checkoutAt({ step: 'details', customer, delivery }),
    );

    expect(screen.getByLabelText('Correo')).toHaveValue('ana@example.com');
    expect(screen.getByLabelText('Ciudad')).toHaveValue('Medellín');
    expect(screen.getByLabelText('Número de la tarjeta')).toHaveValue('');
  });

  it.each([
    [
      'the close button',
      () => userEvent.click(screen.getByRole('button', { name: 'Cerrar' })),
    ],
    ['the Escape key', () => userEvent.keyboard('{Escape}')],
  ])('closes with %s', async (_, close) => {
    const { store } = renderModal();

    await close();

    expect(store.getState().checkout.step).toBe('product');
  });

  it('ignores other keys', async () => {
    const { store } = renderModal();

    await userEvent.keyboard('{Enter}');

    expect(store.getState().checkout.step).toBe('details');
  });
});
