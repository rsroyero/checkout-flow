import { createDocumentClient } from './infrastructure/adapters/persistence/dynamodb/document-client';
import { seedProductsTable } from './infrastructure/adapters/persistence/dynamodb/seed-products-table';
import { seedProducts } from './infrastructure/adapters/persistence/products.seed';
import { loadConfig } from './infrastructure/config/app-config';
import { loadEnvFile } from './infrastructure/config/load-env-file';

async function seed() {
  loadEnvFile('.env');
  const { persistence } = loadConfig(process.env);
  if (persistence.type !== 'dynamodb') {
    throw new Error('Set PERSISTENCE=dynamodb to seed the products table');
  }
  const products = seedProducts();
  const inserted = await seedProductsTable(
    createDocumentClient(),
    persistence.tables.products,
    products,
  );
  console.log(
    `${inserted} of ${products.length} products inserted into ${persistence.tables.products}`,
  );
}
void seed();
