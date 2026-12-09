# checkout-flow · backend

API REST del flujo de checkout, con NestJS 11 y TypeScript. Arquitectura en [docs/arquitectura.md](../docs/arquitectura.md) y endpoints en el [README principal](../README.md#api).

## Configuración

Copia `.env.example` a `.env` y completa la URL del sandbox y las llaves de la pasarela de pagos. `.env` está ignorado por git.

`PERSISTENCE` elige dónde se guardan los datos:

- `memory`: en memoria, con 3 productos de ejemplo. Solo para desarrollo local; no se permite con `NODE_ENV=production`.
- `dynamodb`: en las tablas de `DYNAMODB_*_TABLE`. `npm run build && npm run seed` carga los productos que no existan.

## Comandos

```bash
npm install
npm run start:dev    # http://localhost:3000, Swagger en /docs
npm run build        # compila a dist/
npm test             # pruebas con cobertura
npm run lint         # ESLint + Prettier
```

## Pruebas

`npm test` falla si la cobertura global baja de 90 %. `main.ts`, `lambda.ts`, `seed.ts`, `app.module.ts` y los datos de prueba (`*.fixtures.ts`) no cuentan en la cobertura. Los repositorios de DynamoDB se prueban con el SDK simulado (`aws-sdk-client-mock`), y la API completa con Supertest en `src/app.spec.ts`, con la pasarela simulada.

## Despliegue en AWS

```bash
npm run deploy             # backend y frontend
npm run deploy:frontend    # solo el frontend, sobre el stack existente
```

Requiere el AWS CLI configurado y las dependencias del frontend instaladas. `scripts/deploy.mjs`:

1. Compila el backend y sube el paquete de la Lambda a un bucket de artefactos.
2. Despliega `template.yaml` (stack `checkout-flow`): 3 tablas de DynamoDB, la Lambda (Node.js 22), una API HTTP de API Gateway, el bucket privado del frontend y CloudFront. Los logs quedan 7 días en CloudWatch.
3. Carga los productos en DynamoDB.
4. Compila el frontend con la URL de la API y lo sube al bucket.
5. Imprime las URL del frontend, la API y Swagger.

Las llaves de la pasarela se leen de `.env` y llegan a CloudFormation como parámetros `NoEcho`.
