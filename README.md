# checkout-flow

Aplicación fullstack para comprar un producto pagando con tarjeta de crédito: catálogo con stock, datos de tarjeta y entrega, resumen del pago, resultado y catálogo actualizado.

## Enlaces

| | URL |
|---|---|
| Aplicación | https://d3ssppcxqx7r14.cloudfront.net |
| API | https://hd70b251gc.execute-api.us-east-2.amazonaws.com |
| Swagger (pública) | https://hd70b251gc.execute-api.us-east-2.amazonaws.com/docs |
| Repositorio | https://github.com/rsroyero/checkout-flow |

La pasarela de pagos funciona en modo sandbox: no se mueve dinero real. Tarjetas de prueba: `4242 4242 4242 4242` (aprobada) y `4111 1111 1111 1111` (rechazada), con cualquier CVC y una fecha de vencimiento futura.

## Flujo

1. **Producto:** catálogo con descripción, precio y unidades disponibles. Se elige un producto y la cantidad, y un único botón "Pagar con tarjeta de crédito" inicia el pago.
2. **Tarjeta y entrega:** modal "Pagar con tarjeta de crédito" que valida la tarjeta (detecta Visa y Mastercard) y los datos de entrega. La tarjeta se tokeniza en el navegador.
3. **Resumen:** backdrop con el valor del producto, la tarifa base y el envío.
4. **Estado final:** el backend crea la transacción en `PENDING`, cobra con el token y la cierra como aprobada, rechazada o con error, asignando la entrega y actualizando el stock.
5. **Producto:** el catálogo vuelve a cargar con el stock actualizado.

Si la página se recarga, el progreso se recupera desde `localStorage`, incluido un pago en curso.

## Estructura del repositorio

```
checkout-flow/
├── .claude/    Configuración de Claude Code (skills de arquitectura, pruebas, código limpio y cierre de pasos)
├── backend/    API REST en NestJS e infraestructura (template.yaml)
├── frontend/   Aplicación web en React
├── docs/       Documentación del proyecto
└── CLAUDE.md   Guía para Claude Code
```

## Tecnologías

| Capa | Tecnología |
|---|---|
| Backend | NestJS 11 + TypeScript |
| Frontend | React 19 + Redux Toolkit + TypeScript + Vite |
| Base de datos | Amazon DynamoDB |
| Infraestructura | AWS CloudFormation: Lambda, API Gateway, DynamoDB, S3, CloudFront y CloudWatch |
| Pruebas | Jest (backend: Supertest; frontend: Testing Library) |
| Calidad de código | ESLint + Prettier (backend), oxlint + Prettier (frontend) |

Detalle y versiones en [docs/tecnologias.md](docs/tecnologias.md).

## Arquitectura

**Backend:** arquitectura hexagonal (puertos y adaptadores). El dominio (entidades con sus reglas) y los casos de uso son TypeScript puro; NestJS, DynamoDB y la pasarela de pagos son adaptadores en `infrastructure/`. Detalle en [docs/arquitectura.md](docs/arquitectura.md).

**Frontend:** arquitectura Flux con Redux Toolkit, organizada por funcionalidades (`catalog`, `checkout`). Mobile first con CSS propio (flexbox y grid), desde 320 px de ancho. Detalle en [docs/arquitectura-frontend.md](docs/arquitectura-frontend.md).

Verificación de la regla de dependencias del backend:

```bash
node .claude/skills/hexagonal-architecture/scripts/check-architecture.mjs
```

**Infraestructura en AWS:** todo está en un stack de CloudFormation (`backend/template.yaml`) y se despliega con un comando.

```mermaid
flowchart LR
    U[Navegador] -->|HTTPS| CF[CloudFront] --> S3[(S3 privado<br/>frontend)]
    U -->|HTTPS| AG[API Gateway<br/>HTTP API] --> L[Lambda<br/>NestJS] --> D[(DynamoDB)]
    U -->|tarjeta| P[Pasarela de pagos]
    L -->|token| P
    L --> CW[CloudWatch Logs]
```

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/products` | Catálogo con el stock disponible |
| GET | `/products/:id` | Un producto |
| GET | `/fees` | Tarifa base y costo de envío |
| POST | `/transactions` | Crea la transacción (cliente y entrega incluidos), reserva el stock y cobra con el token de la tarjeta |
| GET | `/transactions/:id` | Transacción con su entrega; si sigue `PENDING`, consulta el resultado en la pasarela |

Errores: 400 datos inválidos, 404 no existe, 409 sin stock, 502 la pasarela no responde, 500 error inesperado (sin detalles). Esquemas de petición y respuesta en [Swagger](https://hd70b251gc.execute-api.us-east-2.amazonaws.com/docs).

## Modelo de datos

Tres tablas de DynamoDB. La entrega se guarda en la misma partición que su transacción.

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

| Tabla | Partition key | Sort key | Contenido |
|---|---|---|---|
| `products` | `productId` | | Catálogo, con stock disponible y stock reservado |
| `customers` | `email` | | Clientes |
| `transactions` | `transactionId` | `recordType` (`TRANSACTION` / `DELIVERY`) | Cada transacción y su entrega |

El stock se reserva al crear la transacción, se descuenta si el pago se aprueba y se libera si el pago falla. Cada cambio actualiza producto, transacción y entrega en una sola operación atómica, con la condición de que el stock no quede negativo, para que dos compras no vendan la misma unidad. Los productos de ejemplo se cargan al desplegar.

Atributos, patrones de acceso y estados en [docs/modelo-de-datos.md](docs/modelo-de-datos.md).

## Pruebas y cobertura

Pruebas unitarias con Jest en los dos proyectos. `npm test` falla si la cobertura global baja de 90 %.

| Proyecto | Suites | Pruebas | Sentencias | Ramas | Funciones | Líneas |
|---|---|---|---|---|---|---|
| Backend | 25 | 219 | 100 % | 93,83 % | 100 % | 100 % |
| Frontend | 21 | 136 | 98,78 % | 98,85 % | 100 % | 99,45 % |

```bash
cd backend && npm test     # o: cd frontend && npm test
```

Qué cubre cada proyecto y qué queda fuera de la cobertura, en [backend/README.md](backend/README.md#pruebas) y [frontend/README.md](frontend/README.md#pruebas).

## Seguridad

- Los datos de la tarjeta nunca llegan al backend: el navegador los envía a la pasarela de pagos, que devuelve un token de un solo uso. Las tablas solo guardan la franquicia y los últimos 4 dígitos.
- HTTPS en el frontend (CloudFront redirige HTTP a HTTPS) y en la API. Encabezados de seguridad con helmet en la API y con CloudFront en el frontend, incluida una Content-Security-Policy que solo permite recursos propios y conexiones a la API y a la pasarela.
- CORS limitado al dominio del frontend; validación de todas las entradas; los montos los calcula el backend.
- Las llaves de la pasarela viven en `.env` (ignorado por git) y llegan a AWS como parámetros `NoEcho`; la Lambda solo tiene permisos sobre sus tablas.
- Logs en JSON en CloudWatch, con el id de cada petición (encabezado `X-Request-Id`): peticiones, transacciones, llamadas a la pasarela y errores, sin datos de la tarjeta, llaves ni datos personales. Detalle en [docs/arquitectura.md](docs/arquitectura.md#logs).

Lineamientos de PCI DSS y OWASP Top 10 en [docs/seguridad.md](docs/seguridad.md).

### Mozilla Observatory

[Resultado del frontend desplegado](https://developer.mozilla.org/en-US/observatory/analyze?host=d3ssppcxqx7r14.cloudfront.net) (8 de diciembre de 2026): **calificación A+, 115/100, 12 de 12 pruebas superadas**.

| Prueba | Resultado |
|---|---|
| Content Security Policy | Implementada sin `unsafe-inline` ni `unsafe-eval` (+5) |
| Strict Transport Security | `max-age` de un año, con `includeSubDomains` |
| Redirección | HTTP redirige a HTTPS |
| Referrer Policy | `strict-origin-when-cross-origin` (+5) |
| X-Frame-Options | `DENY` y `frame-ancestors 'none'` en la CSP (+5) |
| X-Content-Type-Options | `nosniff` |
| Cookies | No usa cookies |
| Subresource Integrity | No aplica: todos los scripts se sirven desde el propio dominio |
| Cross-Origin Resource Sharing | El contenido no se comparte con otros orígenes |
| Cross-Origin Embedder, Opener y Resource Policy | No se exigen para la calificación |

## Ejecución local

Requiere Node.js 22 o superior y npm 10 o superior.

```bash
cd backend
cp .env.example .env     # completa la URL y las llaves del sandbox
npm install
npm run start:dev        # http://localhost:3000 (Swagger en /docs)

cd frontend
cp .env.example .env     # URL del backend y llave pública de la pasarela
npm install
npm run dev              # http://localhost:5173
```

Con `PERSISTENCE=memory` el backend no necesita AWS. Más comandos en [backend/README.md](backend/README.md) y [frontend/README.md](frontend/README.md).

## Despliegue

```bash
cd backend
npm run deploy
```

Despliega el stack `checkout-flow` (tablas, Lambda, API, bucket y CloudFront), carga los productos y publica el frontend compilado contra la API. Requiere el AWS CLI configurado. Si solo cambió el frontend, `npm run deploy:frontend` lo compila y lo publica sobre el stack existente. Detalle en [backend/README.md](backend/README.md#despliegue-en-aws).

## Uso de IA

El proyecto se desarrolló con Claude Code como asistente. Las skills de `.claude/skills/` fijan las convenciones (arquitectura hexagonal, pruebas, código limpio) y el cierre de cada paso: `finish-step` ejecuta el verificador de arquitectura, tipos, lint, pruebas con cobertura y build antes de cada commit.

## Flujo de trabajo con git

- `main` siempre estable.
- Una rama `feature/<nombre>` por funcionalidad, integrada con pull request.
- Mensajes de commit con [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
