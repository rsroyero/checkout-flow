# checkout-flow

Aplicación fullstack para comprar un producto pagando con tarjeta de crédito.

## Estructura del repositorio

```
checkout-flow/
├── .claude/    Configuración de Claude Code (skill de arquitectura hexagonal)
├── backend/    API REST en NestJS
├── docs/       Documentación del proyecto
└── CLAUDE.md   Guía para Claude Code
```

## Tecnologías

| Capa | Tecnología |
|---|---|
| Backend | NestJS 11 + TypeScript |
| Tests | Jest + Supertest |
| Calidad de código | ESLint + Prettier |

Detalle y versiones en [docs/tecnologias.md](docs/tecnologias.md).

## Arquitectura

El backend está organizado con arquitectura hexagonal (puertos y adaptadores). Detalle en [docs/arquitectura.md](docs/arquitectura.md).

Verificación de la regla de dependencias:

```bash
node .claude/skills/hexagonal-architecture/scripts/check-architecture.mjs
```

## Requisitos

- Node.js 22 o superior
- npm 10 o superior

## Inicio rápido

```bash
cd backend
npm install
npm run start:dev    # http://localhost:3000
```

Más comandos en [backend/README.md](backend/README.md).

## Flujo de trabajo con git

- `main` siempre estable.
- Una rama `feature/<nombre>` por funcionalidad, integrada con pull request.
- Mensajes de commit con [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
