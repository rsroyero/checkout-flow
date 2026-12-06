export class Customer {
  constructor(
    readonly id: string,
    readonly email: string,
    readonly fullName: string,
    readonly phoneNumber: string,
    readonly createdAt: Date,
    readonly updatedAt: Date,
  ) {}
}
