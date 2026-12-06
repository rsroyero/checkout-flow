import { Customer } from './customer';

const createdAt = new Date('2026-12-06T15:00:00Z');
const later = new Date('2026-12-10T09:00:00Z');

const createCustomer = (email = 'ana@example.com') =>
  Customer.create('c-001', email, 'Ana Gómez', '3001234567', createdAt);

describe('Customer', () => {
  describe('create', () => {
    it('creates a customer with its data and dates', () => {
      expect(createCustomer()).toEqual(
        expect.objectContaining({
          id: 'c-001',
          email: 'ana@example.com',
          fullName: 'Ana Gómez',
          phoneNumber: '3001234567',
          createdAt,
          updatedAt: createdAt,
        }),
      );
    });

    it('normalizes the email to lowercase without spaces', () => {
      expect(createCustomer('  Ana@Example.COM ').email).toBe(
        'ana@example.com',
      );
    });

    it('uses the current date when no date is given', () => {
      const before = Date.now();

      const customer = Customer.create(
        'c-001',
        'ana@example.com',
        'Ana Gómez',
        '3001234567',
      );

      expect(customer.createdAt.getTime()).toBeGreaterThanOrEqual(before);
    });
  });

  describe('normalizeEmail', () => {
    it('gives the same value for the same email written differently', () => {
      expect(Customer.normalizeEmail('ANA@example.com')).toBe(
        Customer.normalizeEmail(' ana@EXAMPLE.com'),
      );
    });
  });

  describe('updateContact', () => {
    it('changes the name and phone and keeps the id, email and creation date', () => {
      const original = createCustomer();

      const updated = original.updateContact(
        'Ana María Gómez',
        '3109876543',
        later,
      );

      expect(updated).toEqual(
        expect.objectContaining({
          id: 'c-001',
          email: 'ana@example.com',
          fullName: 'Ana María Gómez',
          phoneNumber: '3109876543',
          createdAt,
          updatedAt: later,
        }),
      );
    });

    it('returns a new customer and leaves the original unchanged', () => {
      const original = createCustomer();

      const updated = original.updateContact('Otra', '3000000000', later);

      expect(updated).not.toBe(original);
      expect(original.fullName).toBe('Ana Gómez');
      expect(original.phoneNumber).toBe('3001234567');
    });

    it('uses the current date when no date is given', () => {
      const before = Date.now();

      const updated = createCustomer().updateContact('Otra', '3000000000');

      expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
    });
  });
});
