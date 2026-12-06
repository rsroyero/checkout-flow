---
name: hexagonal-architecture
description: Implementa y revisa código del backend (backend/src) según la arquitectura hexagonal (puertos y adaptadores) del proyecto. Úsala SIEMPRE antes de crear, mover o modificar cualquier archivo en backend/src (entidades, puertos, casos de uso, controladores, repositorios, adaptadores, módulos NestJS) y al revisar código del backend, para decidir en qué capa va cada pieza y verificar que no se viola la regla de dependencias. Triggers: "nuevo endpoint", "caso de uso", "repositorio", "entidad", "adaptador", "puerto", "revisa la arquitectura", "hexagonal", "ports and adapters".
---

# Arquitectura hexagonal del backend

Todo código en `backend/src` pasa por esta skill en dos momentos: **antes de escribirlo** (decidir capa y forma) y **después** (verificar). No se da una tarea del backend por terminada sin la verificación del paso 3.

## Regla de dependencias

```
infrastructure  ──▶  application  ──▶  domain
                         │               │
                         └──▶ shared ◀───┘
```

| Capa | Puede importar | Paquetes npm / Node |
|---|---|---|
| `domain/` | `domain`, `shared` | ❌ ninguno (ni `@nestjs/*`, ni `node:*`, ni SDKs) |
| `application/` | `application`, `domain`, `shared` | ❌ ninguno |
| `shared/` | `shared` | ❌ ninguno |
| `infrastructure/` | todas las capas | ✅ |
| `src/*.ts` (raíz: `app.module.ts`, `main.ts`) | todo; es la raíz de composición | ✅ |

Ninguna capa importa la raíz de composición. No se crean carpetas de primer nivel fuera de estas cuatro.

## Paso 1 · Decidir dónde va cada pieza

| Si el código… | Va en |
|---|---|
| Representa un concepto del negocio y sus invariantes (stock, totales, estados válidos) | `domain/entities/` |
| Enumera valores fijos del negocio (estados) | `domain/enums/` (`enum` de texto, uno por archivo) |
| Describe un error de negocio | `domain/errors/` |
| Define lo que el núcleo necesita del exterior (guardar, consultar, cobrar) | `domain/ports/` (interfaz + token) |
| Orquesta una acción del usuario (comprar, pagar, consultar) | `application/use-cases/` (un caso de uso por archivo) |
| Recibe HTTP, valida el body/params y traduce el resultado a status | `infrastructure/adapters/http/` |
| Habla con la base de datos | `infrastructure/adapters/persistence/` |
| Habla con la pasarela de pagos | `infrastructure/adapters/payment-gateway/` |
| Lee variables de entorno | `infrastructure/config/` |
| Es genérico y no sabe nada del negocio | `shared/` |

Ante la duda: si la lógica respondería igual con otra base de datos u otro framework web, es dominio o aplicación; si cambia al cambiar la tecnología, es infraestructura.

## Paso 2 · Convenciones de implementación

**Dominio**
- TypeScript puro: tipos/clases y funciones sin decoradores ni dependencias externas.
- Las reglas de negocio viven aquí (por ejemplo, "no se puede vender más que el stock"), no en los casos de uso ni en los controladores.
- Las entidades son clases con sus reglas como métodos. Los campos se declaran como parámetros `readonly` del constructor (`constructor(readonly id: string, ...) {}`), sin un tipo `Props` aparte; los parámetros opcionales van al final.
- Los errores de negocio son clases propias en `domain/errors/` que extienden `DomainError` y se lanzan desde el dominio. Nunca son excepciones HTTP: la capa HTTP las traduce a un código de respuesta.
- Las entidades son inmutables: un método que cambia el estado devuelve una entidad nueva.

**Puertos** (`domain/ports/`)
- Una interfaz por puerto, expresada en términos del dominio (recibe y devuelve entidades, nunca tipos de un SDK ni registros de base de datos).
- Junto a la interfaz se exporta su token de inyección: `export const PRODUCT_REPOSITORY = Symbol('ProductRepository');`.

**Casos de uso** (`application/use-cases/`)
- Clases sin decoradores de NestJS. Reciben los puertos por constructor (tipados con la interfaz) y exponen un único método `execute`.
- Solo orquestan: llaman a puertos y a reglas del dominio. No conocen HTTP, DynamoDB ni la pasarela.

**Adaptadores** (`infrastructure/adapters/`)
- Los de salida implementan un puerto (`implements ProductRepository`) y traducen entre el formato externo y las entidades del dominio. Ningún tipo externo cruza hacia adentro.
- Los controladores HTTP solo: validan la entrada (DTOs con `class-validator`), llaman al caso de uso y traducen el resultado a una respuesta HTTP. **Cero lógica de negocio** en el controlador.
- Los DTOs y decoradores (`@ApiProperty`, `@IsString`…) viven solo en infraestructura; las entidades del dominio nunca se decoran.

**Conexión (inyección de dependencias)**
- Los módulos NestJS se ubican en `infrastructure/` o en `app.module.ts`.
- Cada puerto se enlaza a su adaptador con su token: `{ provide: PRODUCT_REPOSITORY, useClass: DynamoProductRepository }`.
- Los casos de uso se registran con fábrica, para que la capa de aplicación siga libre de NestJS:
  ```ts
  {
    provide: GetProductUseCase,
    useFactory: (repo: ProductRepository) => new GetProductUseCase(repo),
    inject: [PRODUCT_REPOSITORY],
  }
  ```

**Pruebas**
- Dominio y casos de uso se prueban con Jest usando dobles en memoria de los puertos; sin `Test.createTestingModule`, sin red, sin AWS.
- Los adaptadores se prueban aislando el cliente externo (SDK o `fetch`) con mocks.
- El archivo de prueba va junto al código: `archivo.ts` → `archivo.spec.ts`.

## Paso 3 · Verificar

1. Ejecuta el verificador automático desde la raíz del repo:
   ```bash
   node .claude/skills/hexagonal-architecture/scripts/check-architecture.mjs
   ```
   Detecta imports entre capas no permitidos, paquetes externos en `domain`/`application`/`shared`, imports de la raíz de composición y carpetas que no son capas. Si falla, corrige y vuelve a ejecutarlo hasta que pase.

2. Revisa a mano lo que el script no puede detectar:
   - [ ] El controlador no contiene reglas de negocio ni condicionales sobre el estado de las entidades.
   - [ ] Los casos de uso dependen de interfaces de puertos, nunca de clases de adaptadores.
   - [ ] Ningún tipo de SDK, registro de base de datos o respuesta de la pasarela aparece en la firma de un puerto.
   - [ ] Las entidades del dominio no tienen decoradores.
   - [ ] Las reglas de negocio están en el dominio y no duplicadas en otra capa.
   - [ ] Cada adaptador nuevo está enlazado a su puerto mediante token en un módulo.

3. Ejecuta las pruebas y el lint del backend (`cd backend && npm test && npm run lint`).

## Paso 4 · Informar

Cierra la tarea con un bloque breve:

```
Revisión de arquitectura hexagonal
- Verificador: ✔ OK (N archivos)
- Checklist manual: ✔ (o la lista de hallazgos y cómo se corrigieron)
- Archivos por capa: domain (…), application (…), infrastructure (…)
```

Si alguna regla se tuvo que romper por una razón de peso, dilo explícitamente con el motivo; nunca lo silencies.
