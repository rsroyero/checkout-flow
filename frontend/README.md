# checkout-flow · frontend

Aplicación web (SPA) del flujo de checkout, construida con [React](https://react.dev/) 19, [Redux Toolkit](https://redux-toolkit.js.org/), TypeScript y [Vite](https://vite.dev/).

## Requisitos

- Node.js 22 o superior
- npm 10 o superior

## Instalación

```bash
npm install
```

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

`main.tsx` no cuenta en la cobertura, porque solo monta la aplicación.

## Calidad de código

```bash
npm run lint         # oxlint
npm run format       # Prettier
```

## Arquitectura

Flux con Redux Toolkit, organizada por funcionalidades. El detalle está en [docs/arquitectura-frontend.md](../docs/arquitectura-frontend.md).

## Estructura

```
frontend/
├── public/                 Archivos estáticos servidos tal cual
├── src/
│   ├── app/                Store de Redux (store.ts) y hooks tipados (hooks.ts)
│   ├── features/           Una carpeta por funcionalidad: slice, componentes y pruebas
│   ├── services/           Clientes del backend y de la pasarela de pagos
│   ├── shared/             Componentes y funciones reutilizables
│   ├── assets/             Imágenes del ejemplo de Vite
│   ├── App.tsx             Componente de ejemplo generado por Vite
│   ├── App.spec.tsx        Prueba unitaria de ejemplo
│   ├── main.tsx            Punto de entrada: crea el store y monta la aplicación en #root
│   └── setup-tests.ts      Configuración de las pruebas (matchers de jest-dom)
├── test/
│   └── asset-stub.cjs      Reemplaza CSS e imágenes al ejecutar las pruebas
├── index.html
├── vite.config.ts
├── tsconfig.json
├── tsconfig.app.json       Código de la aplicación y pruebas
└── tsconfig.node.json      Configuración de Vite
```
