---
name: clean-code
description: Principios de código limpio para checkout-flow (TypeScript, NestJS, arquitectura hexagonal). Define nombres de archivos y símbolos, tamaño y forma de funciones y clases, inmutabilidad, manejo de errores, tipado estricto, comentarios mínimos y YAGNI, con un checklist de revisión. Úsala SIEMPRE al escribir o modificar código en backend/src (y en el frontend cuando exista), y al revisar código. Triggers: "clean code", "código limpio", "refactor", "refactoriza", "revisa el código", "nombres", "legibilidad", "code review".
---

# Código limpio

El PDF de la prueba otorga puntos de bono por código limpio. Estas reglas complementan la skill `hexagonal-architecture` (dónde va cada pieza) y `backend-testing` (cómo se prueba).

## Nombres

- Código, nombres y mensajes de error en **inglés**; documentación en **español**.
- Nombres que dicen qué es o qué hace, sin abreviaturas: `availableStock`, `reserve(quantity)`, `totalAmountInCents`; nunca `qty`, `data`, `tmp`, `obj`.
- Unidades en el nombre: `priceInCents`, `reservationMinutes`.
- Booleanos como pregunta: `isExpired`, `hasStock`.
- Métodos con verbo; clases y tipos con sustantivo.

| Pieza | Archivo | Símbolo |
|---|---|---|
| Entidad | `product.ts` | `Product` |
| Enum | `transaction-status.ts` | `TransactionStatus` |
| Error | `insufficient-stock.error.ts` | `InsufficientStockError` |
| Puerto | `product.repository.ts`, `payment-gateway.ts` | `ProductRepository` + `PRODUCT_REPOSITORY` |
| Caso de uso | `get-product.use-case.ts` | `GetProductUseCase` |
| Prueba | `<archivo>.spec.ts` | |

Archivos en `kebab-case`, clases y tipos en `PascalCase`, variables y métodos en `camelCase`, constantes y tokens en `UPPER_SNAKE_CASE`.

## Funciones y clases

- Una función hace una sola cosa y cabe en la pantalla. Si necesita un comentario para separar partes, son varias funciones.
- Cláusulas de guarda al inicio y retorno temprano, en lugar de `if` anidados:
  ```ts
  if (quantity > this.availableStock) {
    throw new InsufficientStockError(this.id, quantity, this.availableStock);
  }
  return this.withStock(...);
  ```
- Pocos parámetros. Si una función necesita muchos datos de una misma entidad, recibe la entidad (`Transaction.create(id, product, customer, ...)`), no sus campos sueltos.
- Sin repetición: lo que se repite en varios métodos va a un método privado (`withStock`, `close`, `assertValidQuantity`).
- Sin números mágicos: constantes con nombre (`const MILLISECONDS_PER_MINUTE = 60_000`).
- Una clase, un propósito; un archivo, una clase o un tipo principal.

## Inmutabilidad y estado

- Campos `readonly`. Un método que cambia el estado devuelve una instancia nueva; nunca modifica la actual.
- Sin estado global ni variables mutables compartidas. Las dependencias llegan por constructor (puertos) o por parámetro (`now`).

## Errores

- Las reglas violadas lanzan errores del dominio con sus datos (`new InsufficientStockError(productId, requested, available)`), nunca `Error` genérico ni excepciones HTTP en el dominio.
- No atrapes un error si no vas a hacer algo con él. Nunca lo silencies (`catch {}`).

## Tipos

- TypeScript estricto: sin `any` (aunque el lint lo permita), sin `as` para ocultar un error de tipos, sin `!` para saltarse un `null`.
- Tipos de retorno explícitos en los métodos públicos.
- Estados y valores fijos como `enum` de texto, no como cadenas sueltas.

## Comentarios

- El código se explica con nombres. Solo un comentario breve cuando el contrato no se deduce del nombre (por ejemplo, qué es atómico o qué error lanza un puerto).
- Nada de código comentado, `TODO` sin dueño ni `console.log` olvidados.

## Simplicidad (YAGNI)

- Implementa solo lo que pide el paso actual: nada de parámetros, opciones o abstracciones "por si acaso".
- Prefiere lo explícito y aburrido a lo ingenioso.
- Borra lo que no se usa: imports, variables, métodos y archivos de ejemplo.

## Formato

Prettier y ESLint deciden el formato (`npm run lint`). No discutas estilo que la herramienta ya resuelve.

## Checklist de revisión

- [ ] Los nombres se entienden sin leer la implementación.
- [ ] Ninguna función hace más de una cosa ni tiene `if` anidados evitables.
- [ ] No hay código repetido, números mágicos ni código muerto.
- [ ] Los campos son `readonly` y nada se modifica en el lugar.
- [ ] No hay `any`, `as` ni `!` injustificados.
- [ ] Los errores son del dominio y llevan sus datos.
- [ ] Los comentarios son los mínimos.
- [ ] No se agregó nada fuera del alcance del paso.
