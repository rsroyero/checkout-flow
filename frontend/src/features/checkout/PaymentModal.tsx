import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  detectCardBrand,
  formatCardNumber,
  formatExpiry,
} from '../../shared/card';
import { CardBrandLogo } from '../../shared/components/CardBrandLogo';
import { Field } from '../../shared/components/Field';
import {
  checkoutReset,
  selectCheckout,
  submitPaymentDetails,
} from './checkout.slice';
import { selectOrderSummary } from './order-summary';
import {
  fromSavedDetails,
  toPaymentDetails,
  validatePaymentForm,
  type PaymentFormErrors,
  type PaymentFormValues,
} from './payment-form';

const FORMATTERS: Partial<
  Record<keyof PaymentFormValues, (value: string) => string>
> = {
  cardNumber: formatCardNumber,
  expiry: formatExpiry,
  cvc: (value) => value.replace(/\D/g, '').slice(0, 3),
};

export function PaymentModal() {
  const dispatch = useAppDispatch();
  const { customer, delivery, submitting, error } =
    useAppSelector(selectCheckout);
  const summary = useAppSelector(selectOrderSummary);
  const [values, setValues] = useState(() =>
    fromSavedDetails(customer, delivery),
  );
  const [errors, setErrors] = useState<PaymentFormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);
  const brand = detectCardBrand(values.cardNumber);

  useEffect(() => {
    firstField.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dispatch(checkoutReset());
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [dispatch]);

  const update = (event: ChangeEvent<HTMLInputElement>) => {
    const name = event.target.name as keyof PaymentFormValues;
    const format = FORMATTERS[name] ?? ((value: string) => value);
    const next = { ...values, [name]: format(event.target.value) };
    setValues(next);
    if (submitted) {
      setErrors(validatePaymentForm(next));
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validatePaymentForm(values);
    setSubmitted(true);
    setErrors(found);
    const firstInvalid = [...event.currentTarget.elements].find(
      (element): element is HTMLInputElement =>
        element instanceof HTMLInputElement && element.name in found,
    );
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    void dispatch(submitPaymentDetails(toPaymentDetails(values)));
  };

  const field = (name: keyof PaymentFormValues) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: update,
  });

  return (
    <div className="overlay">
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-title"
      >
        <header className="dialog__header">
          <div>
            <h2 id="payment-title">Pago con tarjeta</h2>
            {summary && (
              <p className="dialog__subtitle">
                {summary.product.name} × {summary.quantity}
              </p>
            )}
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Cerrar"
            onClick={() => dispatch(checkoutReset())}
          >
            ×
          </button>
        </header>

        <form className="payment-form" noValidate onSubmit={submit}>
          <fieldset>
            <legend>Tarjeta de crédito</legend>
            <Field
              {...field('cardNumber')}
              ref={firstField}
              label="Número de la tarjeta"
              inputMode="numeric"
              autoComplete="cc-number"
              placeholder="4242 4242 4242 4242"
              adornment={
                <span className="field__brands" aria-live="polite">
                  <CardBrandLogo brand="VISA" active={brand !== 'MASTERCARD'} />
                  <CardBrandLogo brand="MASTERCARD" active={brand !== 'VISA'} />
                </span>
              }
            />
            <div className="field-row">
              <Field
                {...field('expiry')}
                label="Vencimiento"
                inputMode="numeric"
                autoComplete="cc-exp"
                placeholder="MM/AA"
              />
              <Field
                {...field('cvc')}
                label="CVC"
                inputMode="numeric"
                autoComplete="cc-csc"
                placeholder="123"
              />
            </div>
            <Field
              {...field('cardHolder')}
              label="Nombre en la tarjeta"
              autoComplete="cc-name"
            />
          </fieldset>

          <fieldset>
            <legend>Datos de contacto</legend>
            <Field
              {...field('fullName')}
              label="Nombre completo"
              autoComplete="name"
            />
            <Field
              {...field('email')}
              label="Correo"
              type="email"
              autoComplete="email"
            />
            <Field
              {...field('phoneNumber')}
              label="Celular"
              type="tel"
              autoComplete="tel"
            />
          </fieldset>

          <fieldset>
            <legend>Dirección de entrega</legend>
            <Field
              {...field('addressLine')}
              label="Dirección"
              autoComplete="street-address"
            />
            <div className="field-row">
              <Field
                {...field('city')}
                label="Ciudad"
                autoComplete="address-level2"
              />
              <Field
                {...field('region')}
                label="Departamento"
                autoComplete="address-level1"
              />
            </div>
            <Field
              {...field('postalCode')}
              label="Código postal (opcional)"
              inputMode="numeric"
              autoComplete="postal-code"
            />
          </fieldset>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="key key--primary key--block"
            disabled={submitting}
          >
            {submitting ? 'Validando tarjeta…' : 'Continuar al resumen'}
          </button>
          <p className="fine-print">
            Los datos de la tarjeta van directo a la pasarela de pagos: esta
            tienda nunca los recibe ni los guarda.
          </p>
        </form>
      </div>
    </div>
  );
}
