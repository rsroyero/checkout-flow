import {
  emptyPaymentForm,
  fromSavedDetails,
  toPaymentDetails,
  validatePaymentForm,
  type PaymentFormValues,
} from './payment-form';

const now = new Date(2026, 11, 7);

const valid: PaymentFormValues = {
  cardNumber: '4242 4242 4242 4242',
  expiry: '12/29',
  cvc: '123',
  cardHolder: 'Ana Gómez',
  email: 'ana@example.com',
  fullName: 'Ana Gómez',
  phoneNumber: '300 123 4567',
  addressLine: 'Calle 10 # 20-30',
  city: 'Medellín',
  region: 'Antioquia',
  postalCode: '',
};

describe('validatePaymentForm', () => {
  it('accepts a complete form', () => {
    expect(validatePaymentForm(valid, now)).toEqual({});
  });

  it('reports every empty field except the optional postal code', () => {
    expect(
      Object.keys(validatePaymentForm(emptyPaymentForm, now)).sort(),
    ).toEqual(
      [
        'addressLine',
        'cardHolder',
        'cardNumber',
        'city',
        'cvc',
        'email',
        'expiry',
        'fullName',
        'phoneNumber',
        'region',
      ].sort(),
    );
  });

  it.each([
    ['cardNumber', '3782 822463 10005', 'Usa una tarjeta Visa o Mastercard.'],
    [
      'cardNumber',
      '4242 4242 4242 4241',
      'Revisa el número: debe tener 16 dígitos válidos.',
    ],
    [
      'cardNumber',
      '4242 4242 4242',
      'Revisa el número: debe tener 16 dígitos válidos.',
    ],
    ['expiry', '13/29', 'Escribe el vencimiento como MM/AA.'],
    ['expiry', '11/26', 'La tarjeta está vencida.'],
    ['cvc', '12', 'El CVC tiene 3 dígitos.'],
    ['cardHolder', 'Ana 2', 'Escribe el nombre como aparece en la tarjeta.'],
    ['email', 'ana@', 'Escribe un correo válido, como ana@correo.com.'],
    ['phoneNumber', '123', 'Escribe un celular de 7 a 15 dígitos.'],
    ['postalCode', '12', 'El código postal tiene de 4 a 10 dígitos.'],
  ] as const)('rejects %s = %p', (field, value, message) => {
    expect(validatePaymentForm({ ...valid, [field]: value }, now)).toEqual({
      [field]: message,
    });
  });

  it('uses the current date by default', () => {
    expect(validatePaymentForm({ ...valid, expiry: '01/20' })).toEqual({
      expiry: 'La tarjeta está vencida.',
    });
  });
});

describe('toPaymentDetails', () => {
  it('splits the form into card, customer and delivery data', () => {
    expect(toPaymentDetails({ ...valid, postalCode: '050021' })).toEqual({
      card: {
        number: '4242424242424242',
        cvc: '123',
        expMonth: '12',
        expYear: '29',
        cardHolder: 'Ana Gómez',
      },
      customer: {
        email: 'ana@example.com',
        fullName: 'Ana Gómez',
        phoneNumber: '3001234567',
      },
      delivery: {
        addressLine: 'Calle 10 # 20-30',
        city: 'Medellín',
        region: 'Antioquia',
        postalCode: '050021',
      },
    });
  });

  it('leaves out an empty postal code', () => {
    expect(toPaymentDetails(valid).delivery.postalCode).toBeUndefined();
  });

  it('sends empty expiry parts when the expiry is not valid', () => {
    expect(toPaymentDetails({ ...valid, expiry: '1' }).card).toMatchObject({
      expMonth: '',
      expYear: '',
    });
  });
});

describe('fromSavedDetails', () => {
  it('prefills the contact and delivery data but never the card', () => {
    const values = fromSavedDetails(
      { email: 'ana@example.com', fullName: 'Ana', phoneNumber: '3001234567' },
      {
        addressLine: 'Calle 1',
        city: 'Cali',
        region: 'Valle',
        postalCode: '760001',
      },
    );

    expect(values).toMatchObject({
      email: 'ana@example.com',
      city: 'Cali',
      postalCode: '760001',
      cardNumber: '',
    });
  });

  it('starts empty when nothing was saved', () => {
    expect(fromSavedDetails(null, null)).toEqual(emptyPaymentForm);
  });
});
