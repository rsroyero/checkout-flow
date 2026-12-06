# Tecnologías

## Backend

| Tecnología | Versión | Uso |
|---|---|---|
| [Node.js](https://nodejs.org/) | 22 | Entorno de ejecución |
| [TypeScript](https://www.typescriptlang.org/) | 5.9 | Tipado estático, con modo estricto (`"strict": true`) |
| [NestJS](https://nestjs.com/) | 11 | Framework de la API REST |
| [Express](https://expressjs.com/) | 5 | Servidor HTTP usado por NestJS (`@nestjs/platform-express`) |
| [RxJS](https://rxjs.dev/) | 7 | Dependencia interna de NestJS |

**¿Por qué NestJS?** Su sistema de módulos e inyección de dependencias facilita separar el dominio de la infraestructura, como pide la arquitectura hexagonal.

**¿Por qué NestJS 11 y no 12?** NestJS 12 solo funciona con ESM y usa Vitest por defecto. Las pruebas del proyecto se escriben con Jest, que funciona de forma estable con proyectos CommonJS como los de NestJS 11.

## Pruebas

| Tecnología | Versión | Uso |
|---|---|---|
| [Jest](https://jestjs.io/) | 30 | Pruebas unitarias y cobertura |
| [ts-jest](https://kulshekhar.github.io/ts-jest/) | 29 | Ejecuta las pruebas escritas en TypeScript |
| [Supertest](https://github.com/ladjs/supertest) | 7 | Pruebas end-to-end de los endpoints HTTP |

## Calidad de código

| Tecnología | Versión | Uso |
|---|---|---|
| [ESLint](https://eslint.org/) | 9 | Análisis estático (con reglas de `typescript-eslint`) |
| [Prettier](https://prettier.io/) | 3 | Formato de código consistente |
