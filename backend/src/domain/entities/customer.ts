export class Customer {
  constructor(
    readonly id: string,
    /** Lowercase email; identifies the customer across purchases. */
    readonly email: string,
    readonly fullName: string,
    readonly phoneNumber: string,
    readonly createdAt: Date,
    readonly updatedAt: Date,
  ) {}

  /** Creates a customer, normalizing the email to lowercase. */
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

  /** Normalized form of an email, used to find the customer. */
  static normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  /** A returning customer may change their name and phone; the email stays. */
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
