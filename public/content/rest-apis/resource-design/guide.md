# Resource Design

> **In one sentence:** model your API as **resources named with nouns**, let the **HTTP method be the verb**, put **filters, sorting and pagination in the query string**, and evolve it with **versions** that never break existing clients.

A good API is predictable: a developer who has seen two of your endpoints can guess the third. That only happens if everybody follows the same conventions.

## Resources, not actions

In REST, a URL identifies **a thing**, and the method says **what to do with it**:

| ❌ RPC style (verbs) | ✅ REST style (nouns + methods) |
| --- | --- |
| `GET /getAllOrders` | `GET /orders` |
| `GET /getOrder?id=42` | `GET /orders/42` |
| `POST /createOrder` | `POST /orders` |
| `POST /updateOrder` | `PUT /orders/42` or `PATCH /orders/42` |
| `POST /deleteOrder?id=42` | `DELETE /orders/42` |

![A resource tree of nouns on the left; URLs to avoid crossed out on the right](resource-tree.svg)

### The rules of thumb

- **Plural nouns** for collections: `/orders`, `/customers`, `/payment-methods`.
- **IDs** identify one element: `/orders/42`.
- **lowercase kebab-case** in paths; **camelCase** in JSON fields.
- **One level of nesting** to express ownership: `/customers/7/orders`. For the order itself, go back to `/orders/43`.
- **No file extensions or verbs** in paths (`/orders.json`, `/orders/list`).

## Anatomy of a URL

![Anatomy of a REST URL: scheme, host, version, collection, id, sub-collection, filter, sort and pagination](url-anatomy.svg)

- The **path** answers *which resource?*
- The **query string** answers *how do I want to see this collection?* (filter, sort, page, fields).

## See it in action

Five real cases: filtering + pagination, cursor pagination, a sub-resource, an action that is not CRUD, and versioning:

```widget
{ "type": "http", "src": "resource-http.json" }
```

## Filtering and sorting

```text
GET /orders?status=PAID&customerId=7                # filter by fields
GET /orders?createdFrom=2026-12-01&createdTo=2026-12-31
GET /orders?sort=-createdAt,total                   # "-" = descending
GET /products?q=coffee                              # free-text search
GET /orders?fields=id,status,total                  # sparse fieldsets (optional)
```

## Pagination: offset vs. cursor

| | Page / offset | Cursor (keyset) |
| --- | --- | --- |
| Request | `?page=3&size=20` | `?limit=20&after=eyJpZCI6OTd9` |
| SQL | `LIMIT 20 OFFSET 60` | `WHERE id < 97 ORDER BY id DESC LIMIT 20` |
| Jump to page N | ✅ | ❌ (only next/previous) |
| Big tables | ❌ slow (scans the skipped rows) | ✅ fast with an index |
| New rows while paging | ❌ items shift or repeat | ✅ stable |
| Good for | Admin tables, small/medium data | Feeds, infinite scroll, exports, huge tables |

**Always paginate collections** and enforce a **maximum page size** (e.g. 100). An unpaginated endpoint is a production incident waiting for the table to grow.

### In Spring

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
        max-page-size: 100       # nobody can ask for 1,000,000 rows
```

## Actions that aren't CRUD

Some operations are really actions: cancel, approve, refund, resend. Two clean options:

1. **A state change:** `PATCH /orders/43` with `{ "status": "CANCELLED" }` — good when it's just a field.
2. **An action as a sub-resource (noun):** `POST /orders/43/cancellation`, `POST /payments/9/refunds` — good when the action has its own data (reason, refund status) or its own life.

Never: `GET /orders/43/cancel` (a GET must not change data).

## Versioning

| Strategy | Example | Pros | Cons |
| --- | --- | --- | --- |
| **URI** (most common) | `/api/v1/orders` | Visible, easy to test and route | Version in every URL |
| Header / media type | `Accept: application/vnd.shop.v2+json` | Clean URLs | Harder to test, less visible |
| Query parameter | `/orders?version=2` | Simple | Easy to forget, caching issues |

What requires a new version?

| Backward compatible ✅ (no new version) | Breaking ❌ (new version) |
| --- | --- |
| Adding an endpoint | Removing or renaming an endpoint or field |
| Adding an **optional** field to a request | Making a field **required** |
| Adding a field to a response | Changing a field's **type or meaning** |
| Adding a new enum value* | Changing status codes or error formats |

\* Only if clients are told to tolerate unknown values. **Rule for clients:** ignore fields you don't know.

> Keep the old version alive for a deprecation period, announce it, and add a `Deprecation` / `Sunset` header to responses of the old version.

## A consistent response shape

```json
{
  "content": [ { "id": 98, "status": "PAID" } ],
  "page": { "number": 0, "size": 20, "totalElements": 31, "totalPages": 2 }
}
```

- Dates in **ISO 8601** (`2026-12-04T14:00:00Z`), money as **amount + currency**, IDs as strings if they may exceed JavaScript's safe integer.
- Errors with one standard format (`ProblemDetail`, next block).

## Common mistakes

1. Verbs in URLs and `POST` for everything.
2. Unpaginated collections.
3. Deep nesting that mirrors the database (`/customers/7/orders/43/items/2/discounts`).
4. Returning `404` for an empty collection.
5. Breaking changes without a new version.
6. Inconsistent naming (`/paymentMethods` here, `/shipping_addresses` there).

## Key takeaways

- **Nouns** in the path, **methods** as verbs.
- Path = **which resource**; query string = **filter, sort, paginate**.
- **Always paginate**, with a maximum size; cursors for big or fast-changing data.
- Model non-CRUD actions as **state changes or sub-resources**.
- **Version** the API and never ship a breaking change to an existing version.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
