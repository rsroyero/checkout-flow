# checkout-flow

Aplicación fullstack para comprar un producto pagando con tarjeta de crédito.

## Estructura del repositorio

```
checkout-flow/
├── .claude/    Configuración de Claude Code (skills de arquitectura, pruebas, código limpio y cierre de pasos)
├── backend/    API REST en NestJS
├── frontend/   Aplicación web en React
├── docs/       Documentación del proyecto
└── CLAUDE.md   Guía para Claude Code
```

## Tecnologías

| Capa | Tecnología |
|---|---|
| Backend | NestJS 11 + TypeScript |
| Frontend | React 19 + Redux Toolkit + TypeScript + Vite |
| Tests | Jest (backend: Supertest; frontend: Testing Library) |
| Calidad de código | ESLint + Prettier (backend), oxlint + Prettier (frontend) |

Detalle y versiones en [docs/tecnologias.md](docs/tecnologias.md).

## Arquitectura

El backend está organizado con arquitectura hexagonal (puertos y adaptadores). Detalle en [docs/arquitectura.md](docs/arquitectura.md).

El frontend sigue la arquitectura Flux con Redux Toolkit, organizado por funcionalidades. Detalle en [docs/arquitectura-frontend.md](docs/arquitectura-frontend.md).

Verificación de la regla de dependencias:

```bash
node .claude/skills/hexagonal-architecture/scripts/check-architecture.mjs
```

## Modelo de datos

Los datos se guardan en Amazon DynamoDB, en tres tablas:

| Tabla | Partition key | Sort key | Contenido |
|---|---|---|---|
| `products` | `productId` | | Catálogo, con stock disponible y stock reservado |
| `customers` | `email` | | Clientes |
| `transactions` | `transactionId` | `recordType` (`TRANSACTION` / `DELIVERY`) | Cada transacción y su entrega, en la misma partición |

El stock se reserva al crear la transacción, se descuenta si el pago se aprueba y se libera si el pago falla o la reserva vence.

Detalle en [docs/modelo-de-datos.md](docs/modelo-de-datos.md).

## Seguridad

Los datos de la tarjeta nunca llegan al backend ni se guardan: el navegador los envía directamente a la pasarela de pagos, que devuelve un token de un solo uso. Lineamientos de PCI DSS y OWASP Top 10 en [docs/seguridad.md](docs/seguridad.md).

## Requisitos

- Node.js 22 o superior
- npm 10 o superior

## Inicio rápido

```bash
cd backend
npm install
npm run start:dev    # http://localhost:3000

cd frontend
npm install
npm run dev          # http://localhost:5173
```

Más comandos en [backend/README.md](backend/README.md) y [frontend/README.md](frontend/README.md).

## Flujo de trabajo con git

- `main` siempre estable.
- Una rama `feature/<nombre>` por funcionalidad, integrada con pull request.
- Mensajes de commit con [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
