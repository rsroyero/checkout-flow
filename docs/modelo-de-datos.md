# Modelo de datos

El backend guarda sus datos en **Amazon DynamoDB**, en tres tablas: `products`, `customers` y `transactions`.

## Relaciones entre tablas

```mermaid
classDiagram
    direction BT

    class Product["products"] {
        PK productId
        name
        priceInCents
        availableStock
        reservedStock
    }

    class Customer["customers"] {
        PK email
        customerId
        fullName
        phoneNumber
    }

    class Transaction["transactions · TRANSACTION"] {
        PK transactionId
        SK TRANSACTION
        status
        quantity
        totalAmountInCents
    }

    class Delivery["transactions · DELIVERY"] {
        PK transactionId
        SK DELIVERY
        addressLine
        city
        status
    }

    Transaction --> Product : productId
    Transaction --> Customer : customerEmail
    Delivery -- Transaction : misma PK
```

## Tablas

| Tabla | Partition key | Sort key | Índice secundario |
|---|---|---|---|
| `products` | `productId` | | |
| `customers` | `email` | | |
| `transactions` | `transactionId` | `recordType` (`TRANSACTION` / `DELIVERY`) | `pending-expiration-index` (`pendingStatus` / `expiresAt`) |

La entrega se guarda en `transactions`, en la misma partición que su transacción.

## Patrones de acceso

| Patrón | Operación |
|---|---|
| Listar productos | `Scan` en `products` |
| Obtener un producto | `GetItem` en `products` |
| Crear o actualizar un cliente | `PutItem` en `customers` |
| Crear la transacción, reservar el stock y registrar la entrega | `TransactWriteItems` en `products` y `transactions` |
| Obtener una transacción con su entrega | `Query` en `transactions` por `transactionId` |
| Guardar el pago mientras sigue pendiente | `PutItem` condicional en `transactions` |
| Cerrar la transacción con el resultado del pago | `TransactWriteItems` en `transactions` y `products` |
| Listar transacciones pendientes con la reserva vencida | `Query` en `pending-expiration-index` |

## Atributos

Todos los ítems llevan `createdAt` y `updatedAt`. Montos en centavos.

**`products`:** `productId`, `name`, `description`, `imageUrl`, `priceInCents`, `currency`, `availableStock`, `reservedStock`.

**`customers`:** `email`, `customerId`, `fullName`, `phoneNumber`.

**`transactions`, ítem `TRANSACTION`:** `transactionId`, `recordType`, `status` (`PENDING`, `APPROVED`, `DECLINED`, `ERROR`), `pendingStatus`, `expiresAt`, `productId`, `customerId`, `customerEmail`, `quantity`, `unitPriceInCents`, `productAmountInCents`, `baseFeeInCents`, `deliveryFeeInCents`, `totalAmountInCents`, `currency`, `cardBrand`, `cardLastFour`, `gatewayTransactionId`, `statusMessage`.

**`transactions`, ítem `DELIVERY`:** `transactionId`, `recordType`, `deliveryId`, `addressLine`, `city`, `region`, `postalCode`, `status` (`PENDING`, `ASSIGNED`, `CANCELLED`).

## Reserva de stock

Cada producto lleva dos contadores:

- `availableStock`: unidades que se pueden comprar. Es el stock que ve el cliente.
- `reservedStock`: unidades apartadas por compras que esperan el resultado del pago.

```mermaid
stateDiagram-v2
    [*] --> PENDING: crear transacción (reserva el stock)
    PENDING --> APPROVED: pago aprobado (descuenta la reserva)
    PENDING --> DECLINED: pago rechazado (libera la reserva)
    PENDING --> ERROR: error en el pago o reserva vencida (libera la reserva)
    APPROVED --> [*]
    DECLINED --> [*]
    ERROR --> [*]
```

**Ejemplo:** un producto tiene 10 unidades disponibles y un cliente compra 2.

| Paso | Qué pasa con las 2 unidades | `availableStock` | `reservedStock` | Transacción | Entrega |
|---|---|---|---|---|---|
| Antes de la compra | | 10 | 0 | | |
| 1. El cliente paga | Se apartan: nadie más puede comprarlas | 8 | 2 | `PENDING` | `PENDING` |
| 2a. Pago aprobado | Se venden: salen de la reserva | 8 | 0 | `APPROVED` | `ASSIGNED` |
| 2b. Pago rechazado, error o reserva vencida | Se devuelven: otro cliente puede comprarlas | 10 | 0 | `DECLINED` / `ERROR` | `CANCELLED` |

Reglas:

- Solo se reservan unidades si hay suficientes disponibles.
- Una transacción solo se cierra (paso 2a o 2b) si sigue en `PENDING`, así las unidades no se descuentan ni se devuelven dos veces.
- Cada paso actualiza el producto, la transacción y la entrega en un solo `TransactWriteItems`: se aplica todo o nada.
- La actualización del producto solo se aplica si el stock no cambió desde que se leyó (concurrencia optimista); si cambió, se vuelve a leer y a calcular.

## Datos sensibles

- El navegador envía los datos de la tarjeta directamente a la pasarela de pagos, que devuelve un token de un solo uso. El backend solo recibe ese token para crear el cobro.
- Ninguna tabla guarda el número de la tarjeta, el CVC, la fecha de vencimiento ni el token. De la tarjeta solo se guardan la franquicia (`cardBrand`) y los últimos 4 dígitos (`cardLastFour`), para mostrarlos en el resumen.
- Las tablas guardan datos personales del cliente (nombre, email, teléfono y dirección), necesarios para la compra y el envío.

Lineamientos completos en [seguridad.md](seguridad.md).
