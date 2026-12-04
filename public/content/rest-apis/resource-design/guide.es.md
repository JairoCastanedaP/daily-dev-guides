# Diseño de recursos

> **En una frase:** modela tu API como **recursos nombrados con sustantivos**, deja que **el método HTTP sea el verbo**, pon **filtros, ordenamiento y paginación en el query string**, y hazla evolucionar con **versiones** que nunca rompan a los clientes existentes.

Una buena API es predecible: un desarrollador que vio dos de tus endpoints puede adivinar el tercero. Eso solo pasa si todos siguen las mismas convenciones.

## Recursos, no acciones

En REST, una URL identifica **una cosa**, y el método dice **qué hacer con ella**:

| ❌ Estilo RPC (verbos) | ✅ Estilo REST (sustantivos + métodos) |
| --- | --- |
| `GET /getAllOrders` | `GET /orders` |
| `GET /getOrder?id=42` | `GET /orders/42` |
| `POST /createOrder` | `POST /orders` |
| `POST /updateOrder` | `PUT /orders/42` o `PATCH /orders/42` |
| `POST /deleteOrder?id=42` | `DELETE /orders/42` |

![Un árbol de recursos con sustantivos a la izquierda; URLs que se deben evitar tachadas a la derecha](resource-tree.es.svg)

### Las reglas prácticas

- **Sustantivos en plural** para las colecciones: `/orders`, `/customers`, `/payment-methods`.
- Los **IDs** identifican un elemento: `/orders/42`.
- **kebab-case en minúsculas** en las rutas; **camelCase** en los campos JSON.
- **Un nivel de anidamiento** para expresar pertenencia: `/customers/7/orders`. Para el pedido en sí, vuelve a `/orders/43`.
- **Sin extensiones de archivo ni verbos** en las rutas (`/orders.json`, `/orders/list`).

## Anatomía de una URL

![Anatomía de una URL REST: esquema, host, versión, colección, id, sub-colección, filtro, orden y paginación](url-anatomy.es.svg)

- La **ruta** responde *¿qué recurso?*
- El **query string** responde *¿cómo quiero ver esta colección?* (filtrar, ordenar, paginar, campos).

## Míralo en acción

Cinco casos reales: filtrado + paginación, paginación por cursor, un sub-recurso, una acción que no es CRUD y el versionado:

```widget
{ "type": "http", "src": "resource-http.json" }
```

## Filtrar y ordenar

```text
GET /orders?status=PAID&customerId=7                # filtrar por campos
GET /orders?createdFrom=2026-12-01&createdTo=2026-12-31
GET /orders?sort=-createdAt,total                   # "-" = descendente
GET /products?q=coffee                              # búsqueda de texto libre
GET /orders?fields=id,status,total                  # campos parciales (opcional)
```

## Paginación: offset vs. cursor

| | Página / offset | Cursor (keyset) |
| --- | --- | --- |
| Petición | `?page=3&size=20` | `?limit=20&after=eyJpZCI6OTd9` |
| SQL | `LIMIT 20 OFFSET 60` | `WHERE id < 97 ORDER BY id DESC LIMIT 20` |
| Saltar a la página N | ✅ | ❌ (solo siguiente/anterior) |
| Tablas grandes | ❌ lenta (recorre las filas saltadas) | ✅ rápida con un índice |
| Filas nuevas mientras paginas | ❌ los ítems se desplazan o se repiten | ✅ estable |
| Ideal para | Tablas de admin, datos pequeños/medianos | Feeds, scroll infinito, exportaciones, tablas enormes |

**Pagina siempre las colecciones** e impón un **tamaño máximo de página** (p. ej. 100). Un endpoint sin paginar es un incidente de producción esperando a que la tabla crezca.

### En Spring

```java
@GetMapping("/orders")
public Page<OrderSummary> list(@RequestParam(required = false) OrderStatus status,
                               @PageableDefault(size = 20, sort = "createdAt", direction = DESC) Pageable pageable) {
    return orders.search(status, pageable);          // ?page=0&size=20&sort=createdAt,desc
}
```

```yaml
spring:
  data:
    web:
      pageable:
        max-page-size: 100       # nadie puede pedir 1.000.000 de filas
```

## Acciones que no son CRUD

Algunas operaciones son realmente acciones: cancelar, aprobar, reembolsar, reenviar. Dos opciones limpias:

1. **Un cambio de estado:** `PATCH /orders/43` con `{ "status": "CANCELLED" }` — bueno cuando es solo un campo.
2. **Una acción como sub-recurso (sustantivo):** `POST /orders/43/cancellation`, `POST /payments/9/refunds` — bueno cuando la acción tiene sus propios datos (motivo, estado del reembolso) o su propia vida.

Nunca: `GET /orders/43/cancel` (un GET no debe cambiar datos).

## Versionado

| Estrategia | Ejemplo | Pros | Contras |
| --- | --- | --- | --- |
| **URI** (la más común) | `/api/v1/orders` | Visible, fácil de probar y enrutar | La versión en cada URL |
| Encabezado / media type | `Accept: application/vnd.shop.v2+json` | URLs limpias | Más difícil de probar, menos visible |
| Parámetro de query | `/orders?version=2` | Simple | Fácil de olvidar, problemas de caché |

¿Qué requiere una versión nueva?

| Compatible hacia atrás ✅ (sin versión nueva) | Incompatible ❌ (versión nueva) |
| --- | --- |
| Agregar un endpoint | Eliminar o renombrar un endpoint o campo |
| Agregar un campo **opcional** a una petición | Volver **obligatorio** un campo |
| Agregar un campo a una respuesta | Cambiar el **tipo o significado** de un campo |
| Agregar un valor nuevo a un enum* | Cambiar códigos de estado o formatos de error |

\* Solo si los clientes saben que deben tolerar valores desconocidos. **Regla para los clientes:** ignora los campos que no conoces.

> Mantén viva la versión vieja durante un periodo de obsolescencia, anúncialo y agrega un encabezado `Deprecation` / `Sunset` a las respuestas de la versión vieja.

## Una forma de respuesta consistente

```json
{
  "content": [ { "id": 98, "status": "PAID" } ],
  "page": { "number": 0, "size": 20, "totalElements": 31, "totalPages": 2 }
}
```

- Fechas en **ISO 8601** (`2026-12-04T14:00:00Z`), dinero como **monto + moneda**, IDs como texto si pueden superar el entero seguro de JavaScript.
- Errores con un formato estándar (`ProblemDetail`, en el siguiente bloque).

## Errores comunes

1. Verbos en las URLs y `POST` para todo.
2. Colecciones sin paginar.
3. Anidamiento profundo que copia la base de datos (`/customers/7/orders/43/items/2/discounts`).
4. Devolver `404` para una colección vacía.
5. Cambios incompatibles sin una versión nueva.
6. Nombres inconsistentes (`/paymentMethods` aquí, `/shipping_addresses` allá).

## Puntos clave

- **Sustantivos** en la ruta, **métodos** como verbos.
- Ruta = **qué recurso**; query string = **filtrar, ordenar, paginar**.
- **Pagina siempre**, con un tamaño máximo; cursores para datos grandes o que cambian rápido.
- Modela las acciones que no son CRUD como **cambios de estado o sub-recursos**.
- **Versiona** la API y nunca publiques un cambio incompatible en una versión existente.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
