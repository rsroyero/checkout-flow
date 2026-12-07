---
name: backend-testing
description: Convenciones para escribir y revisar las pruebas unitarias del backend de checkout-flow con Jest (entidades del dominio, casos de uso con dobles de los puertos y adaptadores con el cliente externo simulado), manteniendo la cobertura global sobre 90 %. Úsala SIEMPRE antes de crear o modificar un archivo *.spec.ts en backend/src, y al agregar reglas, casos de uso o adaptadores que necesiten pruebas. Triggers: "prueba", "test", "spec", "cobertura", "coverage", "jest", "mock", "doble".
---

# Pruebas del backend

## Reglas generales

- Jest y nada más. El archivo de prueba va junto al código: `archivo.ts` → `archivo.spec.ts`.
- Las reglas de una entidad, un caso de uso o un adaptador se entregan **junto con sus pruebas**, en el mismo paso y el mismo commit.
- `npm test` debe pasar con la cobertura global sobre **90 %** (sentencias, ramas, funciones y líneas). Lo nuevo apunta a 100 %.
- Nombres de `describe` e `it` en inglés: un `describe` por clase y uno por método; el `it` describe el comportamiento (`'moves the units from available to reserved'`).
- Sin comentarios en las pruebas: el nombre del `it` es la explicación.
- Sin red, sin AWS, sin base de datos y sin `Test.createTestingModule` en dominio y casos de uso.

## Datos de prueba

- Fechas fijas al inicio del archivo (`const createdAt = new Date('2026-12-06T15:00:00Z')`) y pasadas como `now` a cada método. Nunca compares contra `new Date()`.
- Un constructor de ayuda por archivo (`buildProduct(availableStock, reservedStock)`, `createPending(quantity)`) que llame al constructor por posición o al método `create` de la entidad. Los argumentos que importan en la prueba son parámetros; el resto, fijos.
- Montos en centavos y ejemplos coherentes con `docs/modelo-de-datos.md` (10 unidades disponibles, se compran 2).

## Entidades del dominio

Para cada método, cubre:

| Caso | Cómo |
|---|---|
| Camino feliz | Verifica los campos que cambian |
| Cada error | `expect(() => ...).toThrow(new XError(...args))`, con los datos exactos del error |
| Entradas inválidas | `it.each([0, -1, 1.5, Number.NaN])` |
| Estados que ya no permiten el cambio | `it.each(Object.entries({ APPROVED: ..., DECLINED: ... }))` |
| Inmutabilidad | Devuelve una instancia nueva (`not.toBe(original)`), el original no cambia y los demás campos se conservan (`expect.objectContaining`) |
| `now` por defecto | Llama sin fecha y compara `updatedAt.getTime()` con un `Date.now()` tomado antes. Cubre así la rama del parámetro por defecto en **cada** método |

## Casos de uso

- Los puertos se reemplazan por dobles; nunca por los adaptadores reales.
- Para verificar llamadas y respuestas, crea cada método del puerto como mock independiente y arma el puerto con ellos. Así `expect(findById)` no rompe la regla `unbound-method` del lint, como pasaría con `expect(repository.findById)`:
  ```ts
  const findById: jest.MockedFunction<ProductRepository['findById']> = jest.fn();
  const useCase = new GetProductUseCase({ findAll: jest.fn(), findById });

  beforeEach(() => findById.mockReset());

  findById.mockResolvedValue(product);
  expect(findById).toHaveBeenCalledWith('p-001');
  ```
- Cuando la prueba depende del estado guardado (stock que cambia, transacción que se cierra), usa un doble en memoria que implemente la interfaz del puerto con un `Map`.
- Verifica el resultado, las llamadas a los puertos (`toHaveBeenCalledWith`) y que los errores del dominio se propagan (`rejects.toThrow(new XError(...))`).

## Adaptadores (infraestructura)

- Aísla el cliente externo (SDK de AWS, `fetch` de la pasarela de pagos) con `jest.fn()` o `jest.spyOn`; nunca llames a servicios reales.
- Prueba la traducción en ambos sentidos (formato externo ↔ entidad del dominio) y que los errores externos se convierten en los errores del dominio que promete el puerto.
- Nunca pongas llaves, URLs reales del sandbox ni términos prohibidos en las pruebas; usa valores ficticios.

## Ejecutar

```bash
npx jest src/ruta/archivo.spec.ts   # un archivo, rápido y sin cobertura
npm test                            # todo, con cobertura y umbral de 90 %
```

Si una rama queda sin cubrir, la tabla de `npm test` muestra la línea en "Uncovered Line #s". Suele ser un parámetro por defecto o un `?? valor` sin probar.
