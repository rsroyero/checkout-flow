import {
  detectCardBrand,
  digitsOnly,
  isExpired,
  parseExpiry,
  passesLuhn,
} from '../../shared/card';
import type { PaymentDetails } from './checkout.slice';

export type PaymentFormValues = {
  cardNumber: string;
  expiry: string;
  cvc: string;
  cardHolder: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  addressLine: string;
  city: string;
  region: string;
  postalCode: string;
};

export type PaymentFormErrors = Partial<
  Record<keyof PaymentFormValues, string>
>;

export const emptyPaymentForm: PaymentFormValues = {
  cardNumber: '',
  expiry: '',
  cvc: '',
  cardHolder: '',
  email: '',
  fullName: '',
  phoneNumber: '',
  addressLine: '',
  city: '',
  region: '',
  postalCode: '',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?\d{7,15}$/;
const POSTAL_CODE = /^\d{4,10}$/;
const CARD_HOLDER = /^[\p{L} ]{5,60}$/u;

const hasLength = (value: string, min: number, max: number): boolean =>
  value.trim().length >= min && value.trim().length <= max;

const cardNumberError = (cardNumber: string): string | undefined => {
  const digits = digitsOnly(cardNumber);
  if (!detectCardBrand(digits)) {
    return 'Usa una tarjeta Visa o Mastercard.';
  }
  if (digits.length !== 16 || !passesLuhn(digits)) {
    return 'Revisa el número: debe tener 16 dígitos válidos.';
  }
  return undefined;
};

const expiryError = (expiry: string, now: Date): string | undefined => {
  const parsed = parseExpiry(expiry);
  if (!parsed) {
    return 'Escribe el vencimiento como MM/AA.';
  }
  return isExpired(parsed, now) ? 'La tarjeta está vencida.' : undefined;
};

export const validatePaymentForm = (
  values: PaymentFormValues,
  now: Date = new Date(),
): PaymentFormErrors => {
  const errors: PaymentFormErrors = {
    cardNumber: cardNumberError(values.cardNumber),
    expiry: expiryError(values.expiry, now),
    cvc: /^\d{3}$/.test(values.cvc) ? undefined : 'El CVC tiene 3 dígitos.',
    cardHolder: CARD_HOLDER.test(values.cardHolder.trim())
      ? undefined
      : 'Escribe el nombre como aparece en la tarjeta.',
    email:
      EMAIL.test(values.email.trim()) && values.email.length <= 254
        ? undefined
        : 'Escribe un correo válido, como ana@correo.com.',
    fullName: hasLength(values.fullName, 3, 100)
      ? undefined
      : 'Escribe tu nombre completo.',
    phoneNumber: PHONE.test(values.phoneNumber.replace(/\s/g, ''))
      ? undefined
      : 'Escribe un celular de 7 a 15 dígitos.',
    addressLine: hasLength(values.addressLine, 5, 200)
      ? undefined
      : 'Escribe la dirección de entrega.',
    city: hasLength(values.city, 2, 100) ? undefined : 'Escribe la ciudad.',
    region: hasLength(values.region, 2, 100)
      ? undefined
      : 'Escribe el departamento.',
    postalCode:
      values.postalCode === '' || POSTAL_CODE.test(values.postalCode)
        ? undefined
        : 'El código postal tiene de 4 a 10 dígitos.',
  };
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message),
  );
};

export const toPaymentDetails = (values: PaymentFormValues): PaymentDetails => {
  const expiry = parseExpiry(values.expiry);
  return {
    card: {
      number: digitsOnly(values.cardNumber),
      cvc: values.cvc,
      expMonth: expiry?.month ?? '',
      expYear: expiry?.year ?? '',
      cardHolder: values.cardHolder.trim(),
    },
    customer: {
      email: values.email.trim(),
      fullName: values.fullName.trim(),
      phoneNumber: values.phoneNumber.replace(/\s/g, ''),
    },
    delivery: {
      addressLine: values.addressLine.trim(),
      city: values.city.trim(),
      region: values.region.trim(),
      postalCode: values.postalCode || undefined,
    },
  };
};

export const fromSavedDetails = (
  customer: PaymentDetails['customer'] | null,
  delivery: PaymentDetails['delivery'] | null,
): PaymentFormValues => ({
  ...emptyPaymentForm,
  ...customer,
  ...delivery,
  postalCode: delivery?.postalCode ?? '',
});
