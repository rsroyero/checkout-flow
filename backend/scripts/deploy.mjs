#!/usr/bin/env node
/**
 * Builds the backend, deploys template.yaml with CloudFormation and seeds the products table.
 * Usage (from backend/): npm run deploy. Reads the settings from backend/.env.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const backend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const buildDir = join(backend, '.aws-build');
const functionDir = join(buildDir, 'function');
const stackName = 'checkout-flow';

process.loadEnvFile(join(backend, '.env'));

const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, {
    cwd: backend,
    stdio: options.capture
      ? ['ignore', 'pipe', options.allowFailure ? 'ignore' : 'inherit']
      : 'inherit',
    encoding: 'utf8',
    shell: options.shell ?? false,
    env: { ...process.env, ...options.env },
  });
  if (result.status !== 0 && !options.allowFailure) {
    throw new Error(`${command} ${args[0] ?? ''} failed`);
  }
  return { ok: result.status === 0, output: (result.stdout ?? '').trim() };
};
const npm = (args, cwd = backend) => run('npm', args, { shell: true, cwd, env: {} });
const aws = (args, options) => run('aws', args, options);

const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name} in backend/.env`);
  return value;
};

console.log('1/5 Compilando');
npm(['run', 'build']);

console.log('2/5 Empaquetando la función con las dependencias de producción');
rmSync(buildDir, { recursive: true, force: true });
mkdirSync(functionDir, { recursive: true });
cpSync(join(backend, 'dist'), join(functionDir, 'dist'), { recursive: true });
for (const file of ['package.json', 'package-lock.json']) {
  cpSync(join(backend, file), join(functionDir, file));
}
spawnSync('npm', ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], {
  cwd: functionDir,
  stdio: 'inherit',
  shell: true,
});

const region = aws(['configure', 'get', 'region'], { capture: true }).output;
const account = aws(['sts', 'get-caller-identity', '--query', 'Account', '--output', 'text'], { capture: true }).output;
const bucket = `${stackName}-artifacts-${account}-${region}`;

console.log('3/5 Subiendo el código a S3');
if (!aws(['s3api', 'head-bucket', '--bucket', bucket], { capture: true, allowFailure: true }).ok) {
  aws(['s3', 'mb', `s3://${bucket}`, '--region', region]);
}
aws([
  'cloudformation', 'package',
  '--template-file', 'template.yaml',
  '--s3-bucket', bucket,
  '--output-template-file', join(buildDir, 'packaged.yaml'),
], { capture: true });

console.log('4/5 Desplegando el stack (tablas, función y API)');
aws([
  'cloudformation', 'deploy',
  '--template-file', join(buildDir, 'packaged.yaml'),
  '--stack-name', stackName,
  '--region', region,
  '--capabilities', 'CAPABILITY_IAM', 'CAPABILITY_AUTO_EXPAND',
  '--no-fail-on-empty-changeset',
  '--parameter-overrides',
  `PaymentGatewayBaseUrl=${required('PAYMENT_GATEWAY_BASE_URL')}`,
  `PaymentGatewayPublicKey=${required('PAYMENT_GATEWAY_PUBLIC_KEY')}`,
  `PaymentGatewayPrivateKey=${required('PAYMENT_GATEWAY_PRIVATE_KEY')}`,
  `PaymentGatewayIntegritySecret=${required('PAYMENT_GATEWAY_INTEGRITY_SECRET')}`,
  `CorsOrigin=${required('CORS_ORIGIN')}`,
  `BaseFeeInCents=${required('BASE_FEE_IN_CENTS')}`,
  `DeliveryFeeInCents=${required('DELIVERY_FEE_IN_CENTS')}`,
  `ReservationMinutes=${required('RESERVATION_MINUTES')}`,
]);

const outputs = Object.fromEntries(
  JSON.parse(
    aws([
      'cloudformation', 'describe-stacks',
      '--stack-name', stackName,
      '--region', region,
      '--query', 'Stacks[0].Outputs',
    ], { capture: true }).output,
  ).map(({ OutputKey, OutputValue }) => [OutputKey, OutputValue]),
);

console.log('5/5 Cargando los productos en DynamoDB');
run('node', ['dist/seed.js'], {
  env: {
    AWS_REGION: region,
    PERSISTENCE: 'dynamodb',
    DYNAMODB_PRODUCTS_TABLE: outputs.ProductsTable,
    DYNAMODB_CUSTOMERS_TABLE: outputs.CustomersTable,
    DYNAMODB_TRANSACTIONS_TABLE: outputs.TransactionsTable,
  },
});

console.log(`\nAPI: ${outputs.ApiUrl}\nSwagger: ${outputs.ApiUrl}/docs`);
