import { render, screen } from '@testing-library/react';
import { Field } from './Field';

describe('Field', () => {
  it('links the label and the input', () => {
    render(<Field name="city" label="Ciudad" defaultValue="Medellín" />);

    expect(screen.getByLabelText('Ciudad')).toHaveValue('Medellín');
    expect(screen.getByLabelText('Ciudad')).not.toHaveAttribute(
      'aria-describedby',
    );
  });

  it('announces the error and marks the input as invalid', () => {
    render(<Field name="city" label="Ciudad" error="Escribe la ciudad." />);

    const input = screen.getByLabelText('Ciudad');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Escribe la ciudad.');
  });
});
