# checkout-flow · backend

API REST del flujo de checkout, construida con [NestJS](https://nestjs.com/) 11 y TypeScript.

## Requisitos

- Node.js 22 o superior
- npm 10 o superior

## Instalación

```bash
npm install
```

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
npm run test:e2e     # pruebas end-to-end (Jest + Supertest)
```

`npm test` muestra cada prueba, la tabla de cobertura por archivo y un resumen. **Falla si la cobertura global baja de 90 %** en sentencias, ramas, funciones o líneas. El reporte HTML queda en `coverage/lcov-report/index.html`.

`main.ts` y los módulos de NestJS (`*.module.ts`) no cuentan en la cobertura, porque solo conectan la aplicación.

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
│   ├── app.controller.ts       Controlador de ejemplo generado por Nest
│   ├── app.controller.spec.ts  Prueba unitaria de ejemplo
│   ├── app.module.ts           Módulo raíz
│   ├── app.service.ts          Servicio de ejemplo
│   └── main.ts                 Punto de entrada (puerto PORT o 3000)
├── test/
│   ├── app.e2e-spec.ts         Prueba e2e de ejemplo
│   └── jest-e2e.json           Configuración de Jest para e2e
├── eslint.config.mjs
├── nest-cli.json
├── tsconfig.json
└── tsconfig.build.json
```
