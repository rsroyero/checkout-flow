# checkout-flow · frontend

SPA del flujo de checkout, con React 19, Redux Toolkit, TypeScript y Vite. Arquitectura en [docs/arquitectura-frontend.md](../docs/arquitectura-frontend.md).

## Configuración

Copia `.env.example` a `.env` y completa la URL del backend, la URL de la pasarela de pagos y su llave **pública** (la privada solo vive en el backend). `.env` está ignorado por git.

## Comandos

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # verifica los tipos y compila a dist/
npm test             # pruebas con cobertura
npm run lint         # oxlint
npm run format       # Prettier
```

## Pruebas

Jest + Testing Library (jsdom), con `@swc/jest`. `npm test` falla si la cobertura global baja de 90 %. `main.tsx` y `src/test-utils/` no cuentan en la cobertura. Los clientes HTTP se prueban con `fetch` simulado, sin red.

## Despliegue

`npm run deploy` (o `npm run deploy:frontend`) desde `backend/` compila el frontend con la URL de la API desplegada y lo publica en S3 + CloudFront. Detalle en [backend/README.md](../backend/README.md#despliegue-en-aws).
