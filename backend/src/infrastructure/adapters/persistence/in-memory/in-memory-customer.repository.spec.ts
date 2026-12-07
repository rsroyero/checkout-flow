import { Customer } from '../../../../domain/entities/customer';
import { InMemoryCustomerRepository } from './in-memory-customer.repository';

const customer = Customer.create(
  'c-001',
  'ana@example.com',
  'Ana Gómez',
  '3001234567',
  new Date('2026-12-06T15:00:00Z'),
);

describe('InMemoryCustomerRepository', () => {
  it('finds a saved customer by email', async () => {
    const repository = new InMemoryCustomerRepository();

    await repository.save(customer);

    await expect(repository.findByEmail('ana@example.com')).resolves.toBe(
      customer,
    );
  });

  it('replaces the customer with the same email', async () => {
    const repository = new InMemoryCustomerRepository();
    const updated = customer.updateContact('Ana María', '3009999999');

    await repository.save(customer);
    await repository.save(updated);

    await expect(repository.findByEmail('ana@example.com')).resolves.toBe(
      updated,
    );
  });

  it('returns null for an unknown email', async () => {
    await expect(
      new InMemoryCustomerRepository().findByEmail('nobody@example.com'),
    ).resolves.toBeNull();
  });
});
