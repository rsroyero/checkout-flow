import { formatMoney } from './money';

describe('formatMoney', () => {
  it('formats cents as Colombian pesos without decimals', () => {
    expect(formatMoney(18_990_000, 'COP').replace(/\s/g, ' ')).toBe(
      '$ 189.900',
    );
  });
});
