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
│   ├── payment/
│   └── use-cases/
├── infrastructure/
│   ├── adapters/
│   │   ├── http/
│   │   ├── persistence/
│   │   │   └── in-memory/
│   │   ├── payment-gateway/
│   │   └── id-generator/
│   ├── config/
│   └── logging/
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
| `application/payment` | Aplica el resultado de la pasarela a la transacción y su entrega; lo usan los casos de uso de transacciones |
| `infrastructure/adapters/http` | Adaptador de entrada: controladores y validación de peticiones |
| `infrastructure/adapters/persistence` | Adaptador de salida: implementación de los repositorios y productos de ejemplo (`products.seed.ts`) |
| `infrastructure/adapters/persistence/dynamodb` | Repositorios en DynamoDB, mapeo entre entidades e ítems y carga inicial de productos |
| `infrastructure/adapters/persistence/in-memory` | Repositorios en memoria, para desarrollo local y pruebas |
| `infrastructure/adapters/payment-gateway` | Adaptador de salida: integración con la pasarela de pagos |
| `infrastructure/adapters/id-generator` | Adaptador de salida: genera ids con UUID v4 (`crypto.randomUUID`) |
| `infrastructure/config` | Configuración y variables de entorno |
| `infrastructure/logging` | Logs en JSON (`TraceLogger`) y el id de la petición en curso (`request-context`, con `AsyncLocalStorage`) |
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
| `Product.applyStockChange(change)` | Mueve unidades entre stock disponible y reservado | `InsufficientStockError` si no hay suficientes disponibles; `InsufficientReservedStockError` si no hay suficientes reservadas |
| `Transaction.create(...)` | Crea la transacción en `PENDING`, copia el precio del producto y calcula el total (precio × cantidad + tarifa base + envío) | `InvalidQuantityError` si la cantidad no es un entero positivo |
| `Transaction.stockChange()` | Unidades que mueve según su estado: `PENDING` las reserva, `APPROVED` vende las reservadas, `DECLINED` y `ERROR` las devuelven a disponibles | |
| `Transaction.attachPayment(...)` | Guarda el id del cobro en la pasarela y los datos de la tarjeta (franquicia y últimos 4); sigue en `PENDING` | `TransactionNotPendingError` si ya no está en `PENDING` |
| `Transaction.approve()` | Pago aprobado: pasa a `APPROVED`, con el cobro ya guardado por `attachPayment` | `TransactionNotPendingError` si ya no está en `PENDING` |
| `Transaction.decline(...)` | Pago rechazado: pasa a `DECLINED` con el motivo | `TransactionNotPendingError` si ya no está en `PENDING` |
| `Transaction.fail(...)` | Error en el pago: pasa a `ERROR` con el motivo | `TransactionNotPendingError` si ya no está en `PENDING` |
| `Delivery.create(...)` | Crea la entrega en `PENDING` | |
| `Delivery.assign()` | Pago aprobado: pasa a `ASSIGNED` | `DeliveryNotPendingError` si ya no está en `PENDING` |
| `Delivery.cancel()` | Pago fallido: pasa a `CANCELLED` | `DeliveryNotPendingError` si ya no está en `PENDING` |
| `Customer.create(...)` | Crea el cliente con el email normalizado (sin espacios y en minúsculas) | |
| `Customer.updateContact(...)` | Cliente que vuelve a comprar: actualiza nombre y teléfono; el email no cambia | |

## Puertos

En `domain/ports/`: interfaces que el dominio necesita del exterior, cada una con su token de inyección. Reciben y devuelven entidades del dominio; los adaptadores de `infrastructure/` las implementan.

| Puerto (token) | Métodos |
|---|---|
| `ProductRepository` (`PRODUCT_REPOSITORY`) | `findAll()`, `findById(id)` |
| `CustomerRepository` (`CUSTOMER_REPOSITORY`) | `findByEmail(email)`, `save(customer)` |
| `TransactionRepository` (`TRANSACTION_REPOSITORY`) | `create(transaction, delivery)`, `close(transaction, delivery)`, `savePayment(transaction)`, `findById(id)` |
| `PaymentGateway` (`PAYMENT_GATEWAY`) | `createPayment(transaction, cardToken)`, `findPayment(gatewayTransactionId)` |
| `IdGenerator` (`ID_GENERATOR`) | `generate()` |

`create` y `close` guardan la transacción, su entrega y el stock del producto en una sola operación atómica. `savePayment` guarda los datos del cobro de una transacción pendiente, sin tocar el stock.

## Casos de uso

En `application/use-cases/`, uno por archivo. Son clases sin decoradores que reciben los puertos por constructor y exponen un único método `execute`.

| Caso de uso | Qué hace | Error |
|---|---|---|
| `ListProductsUseCase` | Devuelve el catálogo | |
| `GetProductUseCase` | Devuelve un producto por id | `ProductNotFoundError` si no existe |
| `CreateTransactionUseCase` | Crea la compra y la cobra (ver abajo) | `ProductNotFoundError`, `InvalidQuantityError`, `InsufficientStockError` |
| `GetTransactionUseCase` | Devuelve la transacción con su entrega. Si sigue `PENDING` con un cobro, consulta la pasarela y, si ya hay resultado, la cierra como en la tabla de abajo | `TransactionNotFoundError` si no existe |

`CreateTransactionUseCase` recibe el producto, la cantidad, los datos del cliente y de la entrega y el token de la tarjeta. La tarifa base y el costo de envío llegan por constructor (`CheckoutSettings`).

1. Valida que el producto exista.
2. Prepara el cliente (nuevo, o con el contacto actualizado si el email ya existe), la transacción y la entrega en `PENDING`, y valida con el dominio que haya stock. Si algo falla, no se guarda nada.
3. Guarda el cliente, y la transacción y la entrega reservando el stock.
4. Cobra con la pasarela de pagos y aplica el resultado:

| Resultado de la pasarela | Transacción | Entrega | Stock |
|---|---|---|---|
| `APPROVED` | `APPROVED` | `ASSIGNED` | Se vende |
| `DECLINED` | `DECLINED` | `CANCELLED` | Se libera |
| `ERROR` o la pasarela no responde | `ERROR` | `CANCELLED` | Se libera |
| `PENDING` | `PENDING`, con el id del cobro | `PENDING` | Sigue reservado |

Un pago rechazado o fallido no lanza un error: el caso de uso devuelve la transacción con su estado.

## Adaptadores

| Puerto | Adaptador con `PERSISTENCE=dynamodb` | Adaptador con `PERSISTENCE=memory` |
|---|---|---|
| `ProductRepository` | `DynamoDbProductRepository` | `InMemoryProductRepository`, cargado con `products.seed.ts` |
| `CustomerRepository` | `DynamoDbCustomerRepository` | `InMemoryCustomerRepository` |
| `TransactionRepository` | `DynamoDbTransactionRepository` | `InMemoryTransactionRepository` |
| `IdGenerator` | `UuidIdGenerator` | |
| `PaymentGateway` | `HttpPaymentGateway` (ver abajo) | |

`persistence.providers.ts` enlaza los puertos de los repositorios según `PERSISTENCE`. Los repositorios en memoria pierden los datos al reiniciar: sirven para desarrollo local y pruebas, y la configuración los rechaza con `NODE_ENV=production`.

Los repositorios no deciden nada del negocio: las unidades que se mueven las dice `Transaction.stockChange()`. El repositorio en memoria las aplica con `Product.applyStockChange`; en DynamoDB:

- Crear y cerrar una transacción escribe el producto, la transacción y la entrega en un solo `TransactWriteItems`.
- El producto se actualiza sumando el cambio a sus contadores (`availableStock + :available`), sin leerlo antes, con la condición de que ninguno quede negativo. Si dos compras piden la última unidad al mismo tiempo, DynamoDB aplica una y cancela la otra, que falla con `InsufficientStockError`.
- Cerrar la transacción o guardar el pago lleva la condición `status = PENDING`: si ya se cerró, falla con `TransactionNotPendingError` y el stock no se toca dos veces.

`HttpPaymentGateway` usa la API REST de la pasarela de pagos:

- `createPayment` lee los tokens de aceptación del comercio (términos y tratamiento de datos personales) con la llave pública. Luego crea el cobro con la llave privada: tarjeta tokenizada, una cuota, referencia igual al id de la transacción y firma de integridad SHA-256 de referencia + monto + moneda + secreto de integridad.
- `findPayment` consulta el cobro con la llave privada.
- Estados: `VOIDED` se trata como `DECLINED`, y un estado desconocido como `ERROR`. Cada petición tiene un límite de 10 segundos; una respuesta con error HTTP lanza `PaymentGatewayRequestError`.
- La URL y las llaves se leen del entorno (`backend/.env`, ignorado por git; nombres en `backend/.env.example`).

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

## Logs

Los logs se escriben en JSON en CloudWatch (`/aws/lambda/checkout-flow-api`, 7 días). Cada línea lleva el `requestId` de la petición: en Lambda es el `awsRequestId` de la invocación (el mismo de las líneas `START`/`REPORT`), en local un UUID. La API lo devuelve en el encabezado `X-Request-Id`.

| Evento | Dónde | Nivel | Campos |
|---|---|---|---|
| `http_request` | `request-logging.middleware.ts` | `log` (2xx–3xx), `warn` (4xx), `error` (5xx) | método, ruta sin query string, código y duración |
| `transaction_created`, `transaction_checked` | `transactions.controller.ts` | `log` | id, estado, producto, cantidad, total, id del cobro y motivo de la pasarela |
| `payment_gateway_request` | `http-payment-gateway.ts` | `log`, o `warn` si la pasarela responde con error (con su `errorType`) | operación (`getMerchant`, `createTransaction`, `findTransaction`), código y duración |
| `payment_gateway_unreachable` | `http-payment-gateway.ts` | `error` | operación, motivo (`TimeoutError`, `TypeError`…) y duración |
| `unexpected_error` | `http-error.filter.ts` | `error` | tipo, mensaje y stack; la respuesta al cliente no lleva detalles |

Nunca se registran cuerpos ni encabezados de las peticiones, query strings, datos del cliente (nombre, correo, teléfono, dirección), datos o token de la tarjeta, llaves, firma ni la ruta `/merchants/{llave pública}`.
