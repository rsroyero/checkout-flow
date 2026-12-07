import { Customer } from '../../../../domain/entities/customer';

export type CustomerItem = {
  email: string;
  customerId: string;
  fullName: string;
  phoneNumber: string;
  createdAt: string;
  updatedAt: string;
};

export const toCustomerItem = (customer: Customer): CustomerItem => ({
  email: customer.email,
  customerId: customer.id,
  fullName: customer.fullName,
  phoneNumber: customer.phoneNumber,
  createdAt: customer.createdAt.toISOString(),
  updatedAt: customer.updatedAt.toISOString(),
});

export const toCustomer = (item: CustomerItem): Customer =>
  new Customer(
    item.customerId,
    item.email,
    item.fullName,
    item.phoneNumber,
    new Date(item.createdAt),
    new Date(item.updatedAt),
  );
