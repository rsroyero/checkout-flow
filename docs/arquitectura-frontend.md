# Arquitectura del frontend

SPA en React con Redux Toolkit, siguiendo la arquitectura Flux: los componentes leen el estado del store y lo cambian solo enviando acciones.

```
Componente ──dispatch(acción)──▶ Store (slices) ──estado──▶ Componente
                │
                └── acción asíncrona (thunk) ──▶ services/ (backend, pasarela de pagos)
```

## Estructura de carpetas

```
frontend/src/
├── app/          Store, hooks tipados y persistencia del checkout
├── features/
│   ├── catalog/  Productos y tarifas: slice, página del catálogo, tarjeta de producto y barra de compra
│   └── checkout/ Proceso de pago: slice, modal de tarjeta y entrega, resumen y resultado
├── services/     Cliente del backend, tokenización de la tarjeta y almacenamiento local
├── shared/       Formato de dinero, utilidades de tarjeta y componentes visuales
├── test-utils/   Datos y servicios falsos para las pruebas
├── App.tsx       Elige la pantalla según el paso del checkout
└── main.tsx      Crea los servicios y el store, restaura el progreso y monta la aplicación
```

| Carpeta | Puede importar |
|---|---|
| `app/` | `features/` (para registrar los slices), `services/` |
| `features/<nombre>/` | `app/`, `services/`, `shared/`; no otra funcionalidad |
| `services/` | `shared/`; sin React ni Redux |
| `shared/` | nada del proyecto |

## Flujo de 5 pantallas

`checkout.step` decide qué se muestra:

| Paso | Pantalla |
|---|---|
| `product` | 1 y 5. Catálogo con precio, descripción y unidades disponibles; se elige un producto (grupo de radio) y la barra de compra tiene la cantidad y el único botón de pago |
| `details` | 2. Modal con la tarjeta (detecta Visa y Mastercard) y los datos de entrega |
| `summary` | 3. Resumen en un backdrop: producto, tarifa base, envío y total |
| `processing` | El mismo backdrop mientras se crea la transacción y se espera el resultado |
| `result` | 4. Estado final; "Volver a la tienda" recarga el catálogo con el stock actualizado |

Al pagar, `payOrder` crea la transacción en el backend y `trackTransaction` consulta su estado cada 2 segundos (hasta 15 veces) mientras siga `PENDING`.

## Servicios inyectados

`makeStore(services, preloadedState)` recibe los servicios (`api`, `cardTokenizer`, `delay`) y los entrega a los thunks como `extra`. `main.tsx` crea los reales con las variables de `.env`; las pruebas pasan servicios falsos, sin red.

## Recuperar el progreso al refrescar

`persistCheckout` guarda el slice `checkout` en `localStorage` en cada cambio, y `main.tsx` lo restaura al cargar. Si la página se recarga mientras se procesa el pago, `resumeCheckout` retoma la consulta de la transacción.

Los datos de la tarjeta solo viven en el estado local del formulario: el número, el CVC y el vencimiento van directo a la pasarela de pagos, y al store llegan únicamente el token de un solo uso, la franquicia y los últimos 4 dígitos. El token se descarta al terminar el pago, y "Volver a la tienda" o "Cancelar compra" borran también los datos personales.

## Reglas

- Los componentes usan `useAppDispatch` y `useAppSelector`, nunca `useDispatch` ni `useSelector` sin tipar.
- Los componentes no llaman a `services/` directamente: lo hacen las acciones asíncronas del slice.
- Cada slice se registra en `combineSlices` dentro de `app/store.ts`.
- La prueba va junto al archivo: `archivo.ts` → `archivo.spec.ts`.

## Diseño

Mobile first con CSS propio (flexbox y grid, sin framework), probado desde 320 px de ancho. Las ilustraciones de los productos son SVG de menos de 2 KB, servidas desde `public/images/products/` con tamaño declarado para que no muevan la página al cargar. La tipografía (IBM Plex Sans) se empaqueta con la aplicación. Los diálogos tienen nombre accesible, foco inicial y cierre con Escape, y las animaciones respetan `prefers-reduced-motion`.
