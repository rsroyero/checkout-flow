# Arquitectura del backend

El backend está organizado con **arquitectura hexagonal** (puertos y adaptadores): las reglas de negocio quedan en el centro y no dependen del framework ni de servicios externos.

## Capas y regla de dependencias

```
infrastructure  ──▶  application  ──▶  domain
```

Las dependencias siempre apuntan hacia el centro:

- `domain` no importa nada de las otras capas ni de NestJS.
- `application` solo importa de `domain` y `shared`.
- `infrastructure` puede importar de todas las capas, porque conecta el núcleo con el exterior.

## Estructura de carpetas

```
backend/src/
├── domain/
│   ├── entities/
│   ├── enums/
│   ├── errors/
│   └── ports/
├── application/
│   └── use-cases/
├── infrastructure/
│   ├── adapters/
│   │   ├── http/
│   │   ├── persistence/
│   │   └── payment-gateway/
│   └── config/
├── shared/
├── app.module.ts
└── main.ts
```

| Carpeta | Responsabilidad |
|---|---|
| `domain/entities` | Entidades del negocio y sus reglas |
| `domain/enums` | Valores fijos del negocio, como los estados |
| `domain/errors` | Errores de negocio |
| `domain/ports` | Interfaces que el dominio necesita del exterior |
| `application/use-cases` | Casos de uso que orquestan el dominio y los puertos |
| `infrastructure/adapters/http` | Adaptador de entrada: controladores y validación de peticiones |
| `infrastructure/adapters/persistence` | Adaptador de salida: implementación de los repositorios |
| `infrastructure/adapters/payment-gateway` | Adaptador de salida: integración con la pasarela de pagos |
| `infrastructure/config` | Configuración y variables de entorno |
| `shared` | Utilidades transversales sin conocimiento del negocio |
| `app.module.ts` | Módulo raíz de NestJS |
| `main.ts` | Punto de entrada de la aplicación |

## Entidades del dominio

En `domain/entities/`, una por archivo. Son clases cuyos campos se declaran como parámetros `readonly` del constructor. Tienen los atributos del [modelo de datos](modelo-de-datos.md), sin los atributos propios de DynamoDB (`recordType`, `pendingStatus`).

| Entidad | Estados (`domain/enums/`) |
|---|---|
| `Product` | |
| `Customer` | |
| `Transaction` | `TransactionStatus`: `PENDING`, `APPROVED`, `DECLINED`, `ERROR` |
| `Delivery` | `DeliveryStatus`: `PENDING`, `ASSIGNED`, `CANCELLED` |

Las entidades son inmutables: un método que cambia el estado devuelve una entidad nueva.

| Método | Regla | Error |
|---|---|---|
| `Product.reserve(quantity)` | Aparta unidades: pasan de disponibles a reservadas | `InsufficientStockError` si no hay suficientes disponibles |
| `Product.confirmReservation(quantity)` | Pago aprobado: las unidades reservadas se venden | `InsufficientReservedStockError` si no hay suficientes reservadas |
| `Product.releaseReservation(quantity)` | Pago fallido o reserva vencida: las unidades vuelven a estar disponibles | `InsufficientReservedStockError` si no hay suficientes reservadas |
| `Transaction.create(...)` | Crea la transacción en `PENDING`, copia el precio del producto y calcula el total (precio × cantidad + tarifa base + envío) y el vencimiento de la reserva | |
| `Transaction.approve(...)` | Pago aprobado: pasa a `APPROVED` | `TransactionNotPendingError` si ya no está en `PENDING` |
| `Transaction.decline(...)` | Pago rechazado: pasa a `DECLINED` con el motivo | `TransactionNotPendingError` si ya no está en `PENDING` |
| `Transaction.fail(...)` | Error en el pago o reserva vencida: pasa a `ERROR` con el motivo | `TransactionNotPendingError` si ya no está en `PENDING` |
| `Delivery.create(...)` | Crea la entrega en `PENDING` | |
| `Delivery.assign()` | Pago aprobado: pasa a `ASSIGNED` | `DeliveryNotPendingError` si ya no está en `PENDING` |
| `Delivery.cancel()` | Pago fallido o reserva vencida: pasa a `CANCELLED` | `DeliveryNotPendingError` si ya no está en `PENDING` |
| `Customer.create(...)` | Crea el cliente con el email normalizado (sin espacios y en minúsculas) | |
| `Customer.updateContact(...)` | Cliente que vuelve a comprar: actualiza nombre y teléfono; el email no cambia | |

Los métodos que reciben una cantidad lanzan `InvalidQuantityError` si no es un entero positivo.

## Puertos

En `domain/ports/`: interfaces que el dominio necesita del exterior, cada una con su token de inyección. Reciben y devuelven entidades del dominio; los adaptadores de `infrastructure/` las implementan.

| Puerto (token) | Métodos |
|---|---|
| `ProductRepository` (`PRODUCT_REPOSITORY`) | `findAll()`, `findById(id)` |
| `CustomerRepository` (`CUSTOMER_REPOSITORY`) | `findByEmail(email)`, `save(customer)` |
| `TransactionRepository` (`TRANSACTION_REPOSITORY`) | `create(transaction, delivery)`, `close(transaction, delivery)`, `findById(id)`, `findExpiredPending(now)` |
| `PaymentGateway` (`PAYMENT_GATEWAY`) | `createPayment(transaction, cardToken)`, `findPayment(gatewayTransactionId)` |

`create` y `close` guardan la transacción, su entrega y el stock del producto en una sola operación atómica.

## Casos de uso

En `application/use-cases/`, uno por archivo. Son clases sin decoradores que reciben los puertos por constructor y exponen un único método `execute`.

| Caso de uso | Qué hace | Error |
|---|---|---|
| `ListProductsUseCase` | Devuelve el catálogo | |
| `GetProductUseCase` | Devuelve un producto por id | `ProductNotFoundError` si no existe |

## Errores del dominio

En `domain/errors/`. Extienden `DomainError` y se lanzan desde el dominio; la capa HTTP los traduce a un código de respuesta.

## Verificación automática

El script `.claude/skills/hexagonal-architecture/scripts/check-architecture.mjs` revisa los imports de `backend/src` y falla si alguno rompe la regla de dependencias:

```bash
node .claude/skills/hexagonal-architecture/scripts/check-architecture.mjs
```

Detecta:

- imports entre capas que no están permitidos (por ejemplo, `domain` importando `infrastructure`);
- paquetes npm o módulos de Node usados en `domain`, `application` o `shared`;
- imports de la raíz de composición (`app.module.ts`, `main.ts`) desde cualquier capa;
- carpetas de primer nivel en `src/` que no corresponden a una capa.

Devuelve código de salida `0` si no hay violaciones y `1` si las hay.
