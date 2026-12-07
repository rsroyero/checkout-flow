import { Customer } from '../../../../domain/entities/customer';
import { CustomerRepository } from '../../../../domain/ports/customer.repository';

export class InMemoryCustomerRepository implements CustomerRepository {
  private readonly customers = new Map<string, Customer>();

  findByEmail(email: string): Promise<Customer | null> {
    return Promise.resolve(this.customers.get(email) ?? null);
  }

  save(customer: Customer): Promise<void> {
    this.customers.set(customer.email, customer);
    return Promise.resolve();
  }
}
