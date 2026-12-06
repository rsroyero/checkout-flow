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
