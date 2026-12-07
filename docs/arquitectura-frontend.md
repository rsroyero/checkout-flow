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
├── app/          Store de Redux y hooks tipados
├── features/     Una carpeta por funcionalidad
├── services/     Comunicación con el exterior
├── shared/       Piezas reutilizables sin lógica de negocio
├── assets/       Imágenes
├── App.tsx       Componente raíz
└── main.tsx      Punto de entrada: crea el store y monta la aplicación
```

| Carpeta | Contenido | Puede importar |
|---|---|---|
| `app/` | `store.ts` (`makeStore`, tipos `RootState` y `AppDispatch`) y `hooks.ts` (`useAppDispatch`, `useAppSelector`) | `features/` (para registrar los slices) |
| `features/<nombre>/` | El slice de Redux, sus acciones asíncronas, sus componentes y sus pruebas | `app/`, `services/`, `shared/` |
| `services/` | Clientes HTTP del backend y tokenización de la tarjeta con la pasarela de pagos. Sin React ni Redux | `shared/` |
| `shared/` | Componentes visuales y funciones puras (formato, validaciones) | nada del proyecto |

## Reglas

- Los componentes usan `useAppDispatch` y `useAppSelector`, nunca `useDispatch` ni `useSelector` sin tipar.
- Los componentes no llaman a `services/` directamente: lo hacen las acciones asíncronas del slice.
- Cada slice se registra en `combineSlices` dentro de `app/store.ts`.
- `makeStore` crea un store nuevo en cada llamada, para que cada prueba use uno propio.
- La prueba va junto al archivo: `archivo.ts` → `archivo.spec.ts`.
