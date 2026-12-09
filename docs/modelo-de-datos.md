# Modelo de datos

Tres tablas de DynamoDB; el diagrama y las claves están en el [README](../README.md#modelo-de-datos). Todos los ítems llevan `createdAt` y `updatedAt`, y los montos van en centavos.

## Atributos

**`products`:** `productId`, `name`, `description`, `imageUrl`, `priceInCents`, `currency`, `availableStock`, `reservedStock`.

**`customers`:** `email`, `customerId`, `fullName`, `phoneNumber`.

**`transactions`, ítem `TRANSACTION`:** `transactionId`, `recordType`, `status`, `productId`, `customerId`, `customerEmail`, `quantity`, `unitPriceInCents`, `productAmountInCents`, `baseFeeInCents`, `deliveryFeeInCents`, `totalAmountInCents`, `currency`, `cardBrand`, `cardLastFour`, `gatewayTransactionId`, `statusMessage`.

**`transactions`, ítem `DELIVERY`:** `transactionId`, `recordType`, `deliveryId`, `addressLine`, `city`, `region`, `postalCode`, `status`.

De la tarjeta solo se guardan la franquicia y los últimos 4 dígitos.

## Patrones de acceso

| Patrón | Operación |
|---|---|
| Listar productos | `Scan` en `products` |
| Obtener un producto | `GetItem` en `products` |
| Crear o actualizar un cliente | `PutItem` en `customers` |
| Crear la transacción con su entrega y reservar el stock | `TransactWriteItems` en `products` y `transactions` |
| Obtener una transacción con su entrega | `Query` en `transactions` por `transactionId` |
| Guardar el pago mientras sigue pendiente | `PutItem` condicional en `transactions` |
| Cerrar la transacción con el resultado del pago | `TransactWriteItems` en `transactions` y `products` |

## Reserva de stock

`availableStock` es lo que ve el cliente; `reservedStock`, las unidades apartadas mientras se espera el resultado del pago. Ejemplo con 10 unidades y una compra de 2:

| Paso | `availableStock` | `reservedStock` | Transacción | Entrega |
|---|---|---|---|---|
| Antes de la compra | 10 | 0 | | |
| Se crea la transacción | 8 | 2 | `PENDING` | `PENDING` |
| Pago aprobado | 8 | 0 | `APPROVED` | `ASSIGNED` |
| Pago rechazado o con error | 10 | 0 | `DECLINED` / `ERROR` | `CANCELLED` |

Cada paso actualiza el producto, la transacción y la entrega en una sola operación, con la condición de que el stock no quede negativo y de que la transacción siga en `PENDING` al cerrarse.
