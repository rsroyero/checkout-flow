export class Customer {
  constructor(
    readonly id: string,
    readonly email: string,
    readonly fullName: string,
    readonly phoneNumber: string,
    readonly createdAt: Date,
    readonly updatedAt: Date,
  ) {}

  static create(
    id: string,
    email: string,
    fullName: string,
    phoneNumber: string,
    now: Date = new Date(),
  ): Customer {
    return new Customer(
      id,
      Customer.normalizeEmail(email),
      fullName,
      phoneNumber,
      now,
      now,
    );
  }

  static normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  updateContact(
    fullName: string,
    phoneNumber: string,
    now: Date = new Date(),
  ): Customer {
    return new Customer(
      this.id,
      this.email,
      fullName,
      phoneNumber,
      this.createdAt,
      now,
    );
  }
}
