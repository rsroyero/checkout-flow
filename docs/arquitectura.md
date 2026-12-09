# Arquitectura del backend

Arquitectura hexagonal (puertos y adaptadores): las reglas de negocio quedan en el centro y no dependen de NestJS, DynamoDB ni la pasarela de pagos.

```
infrastructure  ──▶  application  ──▶  domain
```

`domain` y `application` son TypeScript puro, sin paquetes npm ni módulos de Node. `infrastructure` conecta el núcleo con el exterior.

## Estructura de carpetas

```
backend/src/
├── domain/
│   ├── entities/        Product, Customer, Transaction y Delivery, con sus reglas
│   ├── enums/           Estados de la transacción y de la entrega
│   ├── errors/          Errores de negocio (extienden DomainError)
│   └── ports/           Interfaces hacia el exterior, cada una con su token de inyección
├── application/
│   ├── use-cases/       Un caso de uso por archivo, con un único execute
│   └── payment/         Aplica el resultado de la pasarela a la transacción y su entrega
├── infrastructure/
│   ├── adapters/
│   │   ├── http/            Controladores, DTOs y traducción de errores a HTTP
│   │   ├── persistence/     Repositorios en DynamoDB y en memoria, y productos de ejemplo
│   │   ├── payment-gateway/ Cliente HTTP de la pasarela de pagos
│   │   └── id-generator/    Ids con UUID v4
│   ├── config/          Lectura y validación de las variables de entorno
│   └── logging/         Logs en JSON con el id de la petición
├── app.module.ts        Raíz de composición: enlaza puertos, adaptadores y casos de uso
├── main.ts              Entrada local
├── lambda.ts            Entrada en AWS Lambda
└── seed.ts              Carga los productos en DynamoDB
```

## Dominio

Las entidades son clases inmutables: un método que cambia el estado devuelve una entidad nueva. Una regla violada lanza un error del dominio, que la capa HTTP traduce a un código de respuesta.

| Entidad | Reglas |
|---|---|
| `Product` | `applyStockChange` mueve unidades entre `availableStock` y `reservedStock`; ninguno puede quedar negativo |
| `Transaction` | `create` copia el precio y calcula el total (precio × cantidad + tarifa base + envío). `approve`, `decline` y `fail` solo se aplican en `PENDING`. `stockChange` dice cuántas unidades mueve según el estado |
| `Delivery` | `assign` (pago aprobado) y `cancel` (pago fallido) solo se aplican en `PENDING` |
| `Customer` | Email normalizado; si el cliente vuelve a comprar, se actualizan nombre y teléfono |

| Puerto | Métodos |
|---|---|
| `ProductRepository` | `findAll()`, `findById(id)` |
| `CustomerRepository` | `findByEmail(email)`, `save(customer)` |
| `TransactionRepository` | `create(transaction, delivery)`, `close(transaction, delivery)`, `savePayment(transaction)`, `findById(id)` |
| `PaymentGateway` | `createPayment(transaction, cardToken)`, `findPayment(gatewayTransactionId)` |
| `IdGenerator` | `generate()` |

`create` y `close` guardan la transacción, su entrega y el stock del producto en una sola operación atómica.

## Casos de uso

| Caso de uso | Qué hace |
|---|---|
| `ListProductsUseCase` | Devuelve el catálogo |
| `GetProductUseCase` | Devuelve un producto |
| `CreateTransactionUseCase` | Valida el producto y el stock, guarda el cliente, crea la transacción y la entrega en `PENDING` reservando el stock, y cobra con el token |
| `GetTransactionUseCase` | Devuelve la transacción; si sigue `PENDING`, consulta la pasarela y la cierra si ya hay resultado |

| Resultado de la pasarela | Transacción | Entrega | Stock |
|---|---|---|---|
| `APPROVED` | `APPROVED` | `ASSIGNED` | Se vende |
| `DECLINED` | `DECLINED` | `CANCELLED` | Se libera |
| `ERROR` o la pasarela no responde | `ERROR` | `CANCELLED` | Se libera |
| `PENDING` | `PENDING` | `PENDING` | Sigue reservado |

Un pago rechazado no es un error: la API responde 201 con el estado de la transacción.

## Adaptadores

`PERSISTENCE` elige los repositorios: `dynamodb` en AWS, `memory` solo en local (la configuración lo rechaza con `NODE_ENV=production`).

En DynamoDB, crear y cerrar una transacción escribe el producto, la transacción y la entrega en un solo `TransactWriteItems`. El stock se actualiza sumando el cambio a los contadores, con la condición de que ninguno quede negativo: si dos compras piden la última unidad, una falla con `InsufficientStockError`. Cerrar exige `status = PENDING`, así el stock no se mueve dos veces.

`HttpPaymentGateway` lee los tokens de aceptación del comercio, crea el cobro con la llave privada y una firma de integridad SHA-256 (referencia + monto + moneda + secreto), y consulta su estado. `VOIDED` se trata como `DECLINED` y un estado desconocido como `ERROR`. Cada petición tiene un límite de 10 segundos.

## Verificación automática

```bash
node .claude/skills/hexagonal-architecture/scripts/check-architecture.mjs
```

Falla si un import rompe la regla de dependencias, si `domain` o `application` usan un paquete externo, si alguna capa importa la raíz de composición o si aparece una carpeta de primer nivel que no es una capa.

## Logs

JSON en CloudWatch (`/aws/lambda/checkout-flow-api`, 7 días). Cada línea lleva el `requestId` de la invocación de Lambda, que la API también devuelve en el encabezado `X-Request-Id`.

| Evento | Campos |
|---|---|
| `http_request` | método, ruta, código y duración (`warn` en 4xx, `error` en 5xx) |
| `transaction_created`, `transaction_checked` | id, estado, producto, cantidad, total, id del cobro y motivo |
| `payment_gateway_request` | operación, código, duración y, si falla, el tipo de error |
| `payment_gateway_unreachable` | operación, motivo (`TimeoutError`, `TypeError`…) y duración |
| `unexpected_error` | tipo, mensaje y stack; el cliente recibe un 500 sin detalles |

Nunca se registran cuerpos, encabezados ni query strings, datos del cliente, datos o token de la tarjeta ni llaves.
