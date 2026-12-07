import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

describe('App', () => {
  it('increments the counter on each click', async () => {
    render(<App />);

    await userEvent.click(screen.getByRole('button', { name: 'Count is 0' }));

    expect(
      screen.getByRole('button', { name: 'Count is 1' }),
    ).toBeInTheDocument();
  });
});
