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

## Ejecución

```bash
npm run start:dev    # desarrollo con recarga automática (http://localhost:3000)
npm run build        # compila a dist/
npm run start:prod   # ejecuta la versión compilada
```

## Pruebas

```bash
npm test             # pruebas unitarias (Jest) con cobertura
npm run test:watch   # pruebas unitarias en modo observación, sin cobertura
```

`npm test` muestra cada prueba, la tabla de cobertura por archivo y un resumen. **Falla si la cobertura global baja de 90 %** en sentencias, ramas, funciones o líneas. El reporte HTML queda en `coverage/lcov-report/index.html`.

`main.ts` y los módulos de NestJS (`*.module.ts`) no cuentan en la cobertura, porque solo conectan la aplicación. La API completa se prueba con Supertest en `src/app.spec.ts`, con la pasarela de pagos simulada.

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
│   │   │   │   └── in-memory/  Repositorios en memoria (desarrollo local y e2e)
│   │   │   ├── payment-gateway/ Adaptador de salida (pasarela de pagos)
│   │   │   └── id-generator/   Adaptador de salida (ids con UUID)
│   │   └── config/             Configuración
│   ├── shared/                 Utilidades transversales
│   ├── app.module.ts           Módulo raíz: enlaza puertos, adaptadores y casos de uso
│   └── main.ts                 Punto de entrada: carga .env, configura la API y escucha en PORT
├── .env.example                Variables de entorno necesarias (sin valores secretos)
├── eslint.config.mjs
├── nest-cli.json
├── tsconfig.json
└── tsconfig.build.json
```
