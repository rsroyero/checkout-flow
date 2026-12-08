# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Monorepo `checkout-flow`: aplicación fullstack para comprar un producto pagando con tarjeta de crédito. Contiene el backend (`backend/`, NestJS 11 + TypeScript), el frontend (`frontend/`, React 19 + Redux Toolkit + TypeScript 7 + Vite) y la documentación (`docs/`, en español).

## Comandos (desde `backend/`)

```bash
npm run start:dev                     # servidor con recarga en http://localhost:3000 (PORT)
npm run build                         # compila a dist/ con nest build
npm run lint                          # ESLint + Prettier (con --fix)
npm run deploy                        # despliega backend y frontend en AWS (template.yaml, stack checkout-flow), carga los productos y publica el frontend en S3 + CloudFront
npm run deploy:frontend               # solo compila y publica el frontend sobre el stack existente
npm test                              # pruebas unitarias (src/**/*.spec.ts) con detalle y cobertura; falla si la cobertura global baja de 90 %
npx jest src/ruta/archivo.spec.ts     # una sola prueba por archivo (sin cobertura)
npx jest -t "nombre del test"         # una sola prueba por nombre
```

## Comandos (desde `frontend/`)

```bash
npm run dev                           # servidor de desarrollo en http://localhost:5173
npm run build                         # tsc -b (tipos) + vite build a dist/
npm run lint                          # oxlint
npm run format                        # Prettier
npm test                              # Jest + Testing Library (jsdom) con cobertura; falla si baja de 90 %
npx jest src/ruta/archivo.spec.tsx    # una sola prueba por archivo
```

Las pruebas del frontend usan `@swc/jest` y no `ts-jest`, porque TypeScript 7 (compilador nativo) no ofrece la API que ts-jest necesita. CSS e imágenes se reemplazan en las pruebas por `test/asset-stub.cjs`.

Arquitectura del frontend (`docs/arquitectura-frontend.md`): Flux con Redux Toolkit. `src/app/` tiene el store (`makeStore`, `combineSlices`) y los hooks tipados `useAppDispatch`/`useAppSelector` (los únicos que usan los componentes); `src/features/<nombre>/` agrupa slice, thunks, componentes y pruebas; `src/services/` habla con el backend y la pasarela, sin React ni Redux, y solo lo llaman los thunks; `src/shared/` no importa nada del proyecto. Los servicios se inyectan en los thunks (`makeStore(services, preloadedState)`, `extra`); `main.tsx` los crea con `import.meta.env` (`frontend/.env`) y las pruebas usan `src/test-utils/`. El slice `checkout` (paso del flujo) se guarda en `localStorage` y se restaura al cargar; los datos de la tarjeta nunca entran al store, solo su token, franquicia y últimos 4 dígitos.

Verificador de arquitectura (desde la raíz del repo):

```bash
node .claude/skills/hexagonal-architecture/scripts/check-architecture.mjs   # sale con 0 = OK, 1 = violaciones
```

## Arquitectura del backend

Arquitectura hexagonal (puertos y adaptadores) en `backend/src`, con la regla de dependencias `infrastructure → application → domain`, y `shared/` accesible desde todas:

- `domain/` (entities, enums, errors, ports), `application/use-cases/` y `shared/` son TypeScript puro: no importan `@nestjs/*`, `node:*`, SDKs ni ningún paquete npm, y las entidades no llevan decoradores.
- Las entidades (`domain/entities/`) son clases y sus reglas de negocio son métodos. Los campos se declaran como parámetros `readonly` del constructor, sin tipos `Props` aparte; los opcionales van al final.
- `infrastructure/adapters/` contiene los adaptadores: `http/` (entrada), `persistence/` y `payment-gateway/` (salida). `infrastructure/config/` lee el entorno.
- Los archivos en la raíz de `src/` (`app.module.ts`, `main.ts`) son la raíz de composición: ninguna capa los importa, y no se crean otras carpetas de primer nivel en `src/` (el verificador lo rechaza).
- Cada puerto exporta su interfaz junto a un token `Symbol` (`PRODUCT_REPOSITORY`); el módulo lo enlaza con `{ provide: TOKEN, useClass: Adaptador }`. Los casos de uso no tienen decoradores: se registran con `useFactory` + `inject: [TOKEN]` y exponen un único `execute`.
- Dominio y casos de uso se prueban con dobles en memoria de los puertos, sin `Test.createTestingModule`; el `.spec.ts` va junto al archivo.

**Todo cambio en `backend/src` debe pasar por la skill `hexagonal-architecture`** (`.claude/skills/hexagonal-architecture/SKILL.md`): antes de escribir el código, para decidir la capa, y al terminar, para ejecutar el verificador y el checklist. Una tarea del backend no está terminada si el verificador falla.

Otras skills del proyecto (`.claude/skills/`):

- `backend-testing`: convenciones de las pruebas con Jest; úsala antes de crear o cambiar un `*.spec.ts`.
- `clean-code`: nombres, funciones, inmutabilidad, errores, tipos, comentarios mínimos y YAGNI, con checklist de revisión; úsala al escribir o revisar código.
- `finish-step`: cierre de cada paso. Ejecuta `node .claude/skills/finish-step/scripts/finish-step.mjs` (arquitectura, tipos, lint, pruebas con cobertura ≥ 90 %, build y términos prohibidos) y propone el commit. Los términos prohibidos se leen de `.claude/forbidden-terms.local`, que git ignora.

API HTTP en `infrastructure/adapters/http/` (controladores, DTOs con class-validator, `HttpErrorFilter` que traduce errores del dominio a HTTP, `configureApp` con helmet, CORS, ValidationPipe y Swagger en `/docs`). La configuración se lee del entorno en `infrastructure/config/app-config.ts` (`backend/.env`, nombres en `.env.example`). `PERSISTENCE` (`memory` o `dynamodb`) elige los repositorios en `persistence.providers.ts`; `loadConfig` rechaza `memory` con `NODE_ENV=production`. Los repositorios no deciden el stock: aplican `Transaction.stockChange()` (en memoria con `Product.applyStockChange`; en DynamoDB sumándolo a los contadores en la misma escritura, con la condición de que no queden negativos). La pasarela siempre es el adaptador real `HttpPaymentGateway`. `npm run seed` (tras `npm run build`) carga los productos en DynamoDB.

## Restricciones del proyecto

- **Pruebas con Jest** (requisito). Por eso se usa NestJS 11 (CommonJS) y no NestJS 12 (solo ESM y Vitest por defecto).
- **El repositorio es público y no debe contener el nombre de la empresa de la pasarela de pagos** en ningún archivo, rama ni mensaje. Se habla de "pasarela de pagos" / "payment provider". Las URLs y llaves del sandbox van solo en archivos `.env` (ignorados por git).
- Los datos de la tarjeta nunca deben llegar al backend: se tokenizan en el navegador y el backend solo recibe el token.
