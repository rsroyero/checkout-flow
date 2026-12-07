# checkout-flow · frontend

Aplicación web (SPA) del flujo de checkout, construida con [React](https://react.dev/) 19, [Redux Toolkit](https://redux-toolkit.js.org/), TypeScript y [Vite](https://vite.dev/).

## Requisitos

- Node.js 22 o superior
- npm 10 o superior

## Instalación

```bash
npm install
```

## Configuración

Copia `.env.example` a `.env` y completa la URL del backend, la URL de la pasarela de pagos y su llave **pública** (la privada solo vive en el backend). `.env` está ignorado por git.

## Ejecución

```bash
npm run dev          # desarrollo con recarga automática (http://localhost:5173)
npm run build        # verifica los tipos y compila a dist/
npm run preview      # sirve la versión compilada
```

## Pruebas

```bash
npm test             # pruebas unitarias (Jest + Testing Library) con cobertura
npm run test:watch   # pruebas unitarias en modo observación, sin cobertura
```

`npm test` muestra cada prueba, la tabla de cobertura por archivo y un resumen. **Falla si la cobertura global baja de 90 %** en sentencias, ramas, funciones o líneas. El reporte HTML queda en `coverage/lcov-report/index.html`.

`main.tsx` (solo monta la aplicación) y `src/test-utils/` (datos de prueba) no cuentan en la cobertura. Las pruebas de los clientes HTTP corren en el entorno `node` de Jest, que trae `fetch` y `Response`.

## Calidad de código

```bash
npm run lint         # oxlint
npm run format       # Prettier
```

## Despliegue

Se publica en un bucket S3 privado servido por CloudFront, junto con el backend: `npm run deploy` desde `backend/` compila el frontend con la URL de la API desplegada y lo sube. Detalle en [backend/README.md](../backend/README.md#despliegue-en-aws).

## Arquitectura

Flux con Redux Toolkit, organizada por funcionalidades. El detalle está en [docs/arquitectura-frontend.md](../docs/arquitectura-frontend.md).

## Estructura

```
frontend/
├── public/                 Favicon e ilustraciones SVG de los productos
├── src/
│   ├── app/                Store, hooks tipados y persistencia del checkout en localStorage
│   ├── features/catalog/   Catálogo de productos
│   ├── features/checkout/  Modal de pago, resumen y resultado
│   ├── services/           Cliente del backend, tokenización de la tarjeta y almacenamiento
│   ├── shared/             Utilidades de tarjeta y dinero, componentes visuales
│   ├── test-utils/         Datos y servicios falsos para las pruebas
│   ├── App.tsx             Elige la pantalla según el paso del checkout
│   ├── main.tsx            Punto de entrada: crea servicios y store, y restaura el progreso
│   └── setup-tests.ts      Configuración de las pruebas (matchers de jest-dom)
├── test/
│   └── asset-stub.cjs      Reemplaza CSS e imágenes al ejecutar las pruebas
├── index.html
├── vite.config.ts
├── tsconfig.json
├── tsconfig.app.json       Código de la aplicación y pruebas
└── tsconfig.node.json      Configuración de Vite
```
