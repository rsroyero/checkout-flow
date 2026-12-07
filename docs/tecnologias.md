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

## AWS

| Servicio | Uso |
|---|---|
| DynamoDB | Base de datos: tablas `products`, `customers` y `transactions` con capacidad aprovisionada baja (capa gratuita) |
| Lambda | Ejecuta la API NestJS (Node.js 22, arm64), con [@codegenie/serverless-express](https://github.com/CodeGenieApp/serverless-express) |
| API Gateway (API HTTP) | Expone la Lambda con HTTPS |
| CloudWatch Logs | Logs de la API, 7 días |
| CloudFormation + SAM | Infraestructura como código (`backend/template.yaml`), desplegada con el AWS CLI |
| AWS SDK v3 | `@aws-sdk/client-dynamodb` y `@aws-sdk/lib-dynamodb`; en pruebas, `aws-sdk-client-mock` |

**¿Por qué Lambda y DynamoDB?** Ambos tienen capa gratuita permanente y no cobran por estar encendidos: la API solo consume recursos cuando recibe peticiones.

## Frontend

| Tecnología | Versión | Uso |
|---|---|---|
| [React](https://react.dev/) | 19 | Interfaz de usuario (SPA) |
| [Redux Toolkit](https://redux-toolkit.js.org/) | 2 | Estado global con la arquitectura Flux (con `react-redux` 9) |
| [TypeScript](https://www.typescriptlang.org/) | 7 | Tipado estático, con modo estricto (`"strict": true`) |
| [Vite](https://vite.dev/) | 8 | Servidor de desarrollo y compilación |
| [IBM Plex Sans](https://fontsource.org/fonts/ibm-plex-sans) | 5 | Tipografía, empaquetada con `@fontsource-variable` (sin depender de una CDN) |

## Pruebas

| Tecnología | Versión | Uso |
|---|---|---|
| [Jest](https://jestjs.io/) | 30 | Pruebas unitarias y cobertura |
| [ts-jest](https://kulshekhar.github.io/ts-jest/) | 29 | Backend: ejecuta las pruebas escritas en TypeScript |
| [Supertest](https://github.com/ladjs/supertest) | 7 | Backend: pruebas end-to-end de los endpoints HTTP |
| [@swc/jest](https://swc.rs/docs/usage/jest) | 0.2 | Frontend: ejecuta las pruebas escritas en TypeScript y JSX |
| [Testing Library](https://testing-library.com/) | 16 | Frontend: pruebas de componentes como los usa la persona, en un DOM simulado (jsdom), con `user-event` para clics y escritura |

**¿Por qué @swc/jest en el frontend?** El frontend usa TypeScript 7, el compilador nativo, que no ofrece la API de JavaScript que necesita ts-jest. SWC transforma el código sin depender de TypeScript.

## Calidad de código

| Tecnología | Versión | Uso |
|---|---|---|
| [ESLint](https://eslint.org/) | 9 | Backend: análisis estático (con reglas de `typescript-eslint`) |
| [oxlint](https://oxc.rs/) | 1 | Frontend: análisis estático, con reglas de React y TypeScript |
| [Prettier](https://prettier.io/) | 3 | Formato de código consistente |
