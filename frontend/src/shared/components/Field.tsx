import type { InputHTMLAttributes, ReactNode, Ref } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  name: string;
  label: string;
  error?: string;
  adornment?: ReactNode;
  ref?: Ref<HTMLInputElement>;
};

export function Field({ name, label, error, adornment, ...input }: Props) {
  const errorId = `${name}-error`;
  return (
    <div className={`field${error ? ' field--invalid' : ''}`}>
      <label htmlFor={name}>{label}</label>
      <div className="field__control">
        <input
          id={name}
          name={name}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          {...input}
        />
        {adornment}
      </div>
      {error && (
        <p id={errorId} className="field__error">
          {error}
        </p>
      )}
    </div>
  );
}
