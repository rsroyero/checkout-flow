import { Product } from '../../../domain/entities/product';

const SEEDED_AT = new Date('2026-12-01T00:00:00Z');

const seedProduct = (
  id: string,
  name: string,
  description: string,
  priceInCents: number,
  availableStock: number,
): Product =>
  new Product(
    id,
    name,
    description,
    `/images/products/${id}.webp`,
    priceInCents,
    'COP',
    availableStock,
    0,
    SEEDED_AT,
    SEEDED_AT,
  );

export const seedProducts = (): Product[] => [
  seedProduct(
    'mechanical-keyboard',
    'Teclado mecánico',
    'Teclado mecánico 75 % con switches rojos, retroiluminación RGB y conexión USB-C.',
    18_990_000,
    10,
  ),
  seedProduct(
    'wireless-mouse',
    'Mouse inalámbrico',
    'Mouse ergonómico inalámbrico de 6 botones, con batería recargable de 70 horas.',
    8_990_000,
    15,
  ),
  seedProduct(
    'noise-cancelling-headphones',
    'Audífonos con cancelación de ruido',
    'Audífonos de diadema con cancelación activa de ruido y 30 horas de batería.',
    24_990_000,
    8,
  ),
];
