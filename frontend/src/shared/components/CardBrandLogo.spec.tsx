import { render, screen } from '@testing-library/react';
import { CardBrandLogo } from './CardBrandLogo';

describe('CardBrandLogo', () => {
  it('renders an accessible Visa logo', () => {
    render(<CardBrandLogo brand="VISA" />);

    expect(screen.getByRole('img', { name: 'Visa' })).not.toHaveClass(
      'card-logo--muted',
    );
  });

  it('mutes a logo that is not active', () => {
    render(<CardBrandLogo brand="MASTERCARD" active={false} />);

    expect(screen.getByRole('img', { name: 'Mastercard' })).toHaveClass(
      'card-logo--muted',
    );
  });
});
