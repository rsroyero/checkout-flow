# checkout-flow · backend

API REST del flujo de checkout, construida con [NestJS](https://nestjs.com/) 11 y TypeScript.

## Requisitos

- Node.js 22 o superior
- npm 10 o superior

## Instalación

```bash
npm install
```

## Configuración

Copia `.env.example` a `.env` y completa la URL del sandbox y las llaves de la pasarela de pagos. `.env` está ignorado por git: las llaves nunca se versionan.

`PERSISTENCE` elige dónde se guardan los datos:

- `memory`: en memoria, con 3 productos de ejemplo. Para desarrollo local; se pierde al reiniciar y no se permite con `NODE_ENV=production`.
- `dynamodb`: en las tablas de `DYNAMODB_*_TABLE`, con las credenciales y la región de AWS del entorno. Para cargar los productos (solo inserta los que no existen):

  ```bash
  npm run build && npm run seed
  ```

## Ejecución

```bash
npm run start:dev    # desarrollo con recarga automática (http://localhost:3000)
npm run build        # compila a dist/
npm run start:prod   # ejecuta la versión compilada
```

## Despliegue en AWS

```bash
npm run deploy
```

Despliega toda la aplicación (backend y frontend). Requiere el AWS CLI con credenciales y región configuradas (`aws configure`) y las dependencias del frontend instaladas. El script `scripts/deploy.mjs`:

1. Compila y arma el paquete de la función con las dependencias de producción (`.aws-build/`, ignorado por git).
2. Sube el código a un bucket S3 privado de artefactos (lo crea la primera vez).
3. Despliega `template.yaml` con CloudFormation (stack `checkout-flow`): las 3 tablas de DynamoDB, la función Lambda (Node.js 22, `src/lambda.ts`), una API HTTP de API Gateway con HTTPS y, para el frontend, un bucket S3 privado servido por CloudFront. Los logs quedan en CloudWatch durante 7 días.
4. Carga los productos en DynamoDB (solo los que no existen).
5. Compila el frontend con la URL de la API desplegada y la URL y llave pública de la pasarela de `.env`.
6. Lo sube al bucket: los archivos de `assets/` (con hash en el nombre) se guardan en caché un año; `index.html` y el resto se revalidan en cada visita.
7. Imprime la URL del frontend, de la API y de Swagger.

Si solo cambió el frontend y el stack ya existe, `npm run deploy:frontend` hace únicamente los pasos 5 y 6: toma la URL de la API de las salidas del stack.

Las llaves de la pasarela se leen de `.env` y llegan a CloudFormation como parámetros `NoEcho`: no se versionan ni se muestran en la consola de CloudFormation. La función corre con `NODE_ENV=production` y `PERSISTENCE=dynamodb`, y su rol solo puede leer y escribir sus 3 tablas. Su `CORS_ORIGIN` es el dominio de CloudFront, que el stack conoce, así que en AWS no se toma de `.env`.

El bucket del frontend no es público: solo CloudFront lo lee (Origin Access Control). CloudFront redirige HTTP a HTTPS y agrega encabezados de seguridad: `Content-Security-Policy`, HSTS, `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy`. La CSP solo permite recursos del propio dominio y conexiones a la API y a la pasarela; la URL de la pasarela llega como parámetro desde `.env`.

## Pruebas

```bash
npm test             # pruebas unitarias (Jest) con cobertura
npm run test:watch   # pruebas unitarias en modo observación, sin cobertura
```

`npm test` muestra cada prueba, la tabla de cobertura por archivo y un resumen. **Falla si la cobertura global baja de 90 %** en sentencias, ramas, funciones o líneas. El reporte HTML queda en `coverage/lcov-report/index.html`.

`main.ts`, `lambda.ts`, `seed.ts`, los módulos de NestJS (`*.module.ts`) y los datos de prueba (`*.fixtures.ts`) no cuentan en la cobertura. Los repositorios de DynamoDB se prueban con el SDK simulado (`aws-sdk-client-mock`). La API completa se prueba con Supertest en `src/app.spec.ts`, con la pasarela de pagos simulada.

## API

Documentación Swagger en `http://localhost:3000/docs`.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/products` | Catálogo con el stock disponible |
| GET | `/products/:id` | Un producto |
| GET | `/fees` | Tarifa base y costo de envío |
| POST | `/transactions` | Crea la transacción (cliente y entrega incluidos), reserva el stock y cobra con el token de la tarjeta |
| GET | `/transactions/:id` | Transacción con su entrega; si sigue `PENDING`, consulta el resultado en la pasarela |

Errores: 400 datos inválidos, 404 no existe, 409 sin stock, 502 la pasarela no responde, 500 error inesperado (sin detalles).

## Calidad de código

```bash
npm run lint         # ESLint
npm run format       # Prettier
```

## Arquitectura

Arquitectura hexagonal (puertos y adaptadores). El detalle está en [docs/arquitectura.md](../docs/arquitectura.md).

## Estructura

```
backend/
├── src/
│   ├── domain/
│   │   ├── entities/           Entidades y reglas de negocio
│   │   ├── errors/             Errores de dominio
│   │   └── ports/              Interfaces hacia el exterior
│   ├── application/
│   │   └── use-cases/          Casos de uso
│   ├── infrastructure/
│   │   ├── adapters/
│   │   │   ├── http/           Adaptador de entrada (controladores)
│   │   │   ├── persistence/    Adaptador de salida (repositorios y productos de ejemplo)
│   │   │   │   ├── dynamodb/   Repositorios en DynamoDB y carga de productos
│   │   │   │   └── in-memory/  Repositorios en memoria (desarrollo local y pruebas)
│   │   │   ├── payment-gateway/ Adaptador de salida (pasarela de pagos)
│   │   │   └── id-generator/   Adaptador de salida (ids con UUID)
│   │   └── config/             Configuración
│   ├── shared/                 Utilidades transversales
│   ├── app.module.ts           Módulo raíz: enlaza puertos, adaptadores y casos de uso
│   ├── main.ts                 Punto de entrada local: carga .env, configura la API y escucha en PORT
│   ├── lambda.ts               Punto de entrada en AWS Lambda (API Gateway → Express → NestJS)
│   └── seed.ts                 Carga los productos en la tabla de DynamoDB (npm run seed)
├── .env.example                Variables de entorno necesarias (sin valores secretos)
├── template.yaml               Infraestructura en AWS (CloudFormation con la transformación SAM)
├── scripts/deploy.mjs          Despliegue en AWS (npm run deploy)
├── eslint.config.mjs
├── nest-cli.json
├── tsconfig.json
└── tsconfig.build.json
```
