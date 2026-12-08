#!/usr/bin/env node
/**
 * Builds the backend, deploys template.yaml with CloudFormation, seeds the products table
 * and publishes the frontend built against the deployed API.
 * Usage (from backend/): npm run deploy. Reads the settings from backend/.env.
 * npm run deploy:frontend only rebuilds and publishes the frontend on the existing stack.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const backend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const frontend = resolve(backend, '..', 'frontend');
const buildDir = join(backend, '.aws-build');
const functionDir = join(buildDir, 'function');
const stackName = 'checkout-flow';
const frontendOnly = process.argv.includes('--frontend-only');

process.loadEnvFile(join(backend, '.env'));

const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? backend,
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
const npm = (args, options = {}) => run('npm', args, { shell: true, ...options });
const aws = (args, options) => run('aws', args, options);

const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name} in backend/.env`);
  return value;
};
const gatewayUrl = required('PAYMENT_GATEWAY_BASE_URL').replace(/\/+$/, '');

const totalSteps = frontendOnly ? 2 : 7;
let currentStep = 0;
const step = (label) => console.log(`${++currentStep}/${totalSteps} ${label}`);

const region = aws(['configure', 'get', 'region'], { capture: true }).output;

const deployStack = () => {
  step('Compilando');
  npm(['run', 'build']);

  step('Empaquetando la función con las dependencias de producción');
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

  const account = aws(['sts', 'get-caller-identity', '--query', 'Account', '--output', 'text'], { capture: true }).output;
  const bucket = `${stackName}-artifacts-${account}-${region}`;

  step('Subiendo el código a S3');
  if (!aws(['s3api', 'head-bucket', '--bucket', bucket], { capture: true, allowFailure: true }).ok) {
    aws(['s3', 'mb', `s3://${bucket}`, '--region', region]);
  }
  aws([
    'cloudformation', 'package',
    '--template-file', 'template.yaml',
    '--s3-bucket', bucket,
    '--output-template-file', join(buildDir, 'packaged.yaml'),
  ], { capture: true });

  step('Desplegando el stack (tablas, función, API y frontend)');
  aws([
    'cloudformation', 'deploy',
    '--template-file', join(buildDir, 'packaged.yaml'),
    '--stack-name', stackName,
    '--region', region,
    '--capabilities', 'CAPABILITY_IAM', 'CAPABILITY_AUTO_EXPAND',
    '--no-fail-on-empty-changeset',
    '--parameter-overrides',
    `PaymentGatewayBaseUrl=${gatewayUrl}`,
    `PaymentGatewayPublicKey=${required('PAYMENT_GATEWAY_PUBLIC_KEY')}`,
    `PaymentGatewayPrivateKey=${required('PAYMENT_GATEWAY_PRIVATE_KEY')}`,
    `PaymentGatewayIntegritySecret=${required('PAYMENT_GATEWAY_INTEGRITY_SECRET')}`,
    `BaseFeeInCents=${required('BASE_FEE_IN_CENTS')}`,
    `DeliveryFeeInCents=${required('DELIVERY_FEE_IN_CENTS')}`,
  ]);
};

const readStackOutputs = () =>
  Object.fromEntries(
    JSON.parse(
      aws([
        'cloudformation', 'describe-stacks',
        '--stack-name', stackName,
        '--region', region,
        '--query', 'Stacks[0].Outputs',
      ], { capture: true }).output,
    ).map(({ OutputKey, OutputValue }) => [OutputKey, OutputValue]),
  );

const seedProducts = (outputs) => {
  step('Cargando los productos en DynamoDB');
  run('node', ['dist/seed.js'], {
    env: {
      AWS_REGION: region,
      PERSISTENCE: 'dynamodb',
      DYNAMODB_PRODUCTS_TABLE: outputs.ProductsTable,
      DYNAMODB_CUSTOMERS_TABLE: outputs.CustomersTable,
      DYNAMODB_TRANSACTIONS_TABLE: outputs.TransactionsTable,
    },
  });
};

const publishFrontend = (outputs) => {
  step('Compilando el frontend contra la API desplegada');
  npm(['run', 'build'], {
    cwd: frontend,
    env: {
      VITE_API_URL: outputs.ApiUrl,
      VITE_PAYMENT_GATEWAY_URL: gatewayUrl,
      VITE_PAYMENT_GATEWAY_PUBLIC_KEY: required('PAYMENT_GATEWAY_PUBLIC_KEY'),
    },
  });

  step('Publicando el frontend en S3');
  const site = `s3://${outputs.FrontendBucket}`;
  const dist = join(frontend, 'dist');
  aws(['s3', 'sync', join(dist, 'assets'), `${site}/assets`, '--delete', '--cache-control', 'public, max-age=31536000, immutable']);
  aws(['s3', 'sync', dist, site, '--delete', '--exclude', 'assets/*', '--cache-control', 'no-cache']);
};

if (!frontendOnly) deployStack();
const outputs = readStackOutputs();
if (!frontendOnly) seedProducts(outputs);
publishFrontend(outputs);

console.log(`\nFrontend: ${outputs.FrontendUrl}\nAPI: ${outputs.ApiUrl}\nSwagger: ${outputs.ApiUrl}/docs`);
