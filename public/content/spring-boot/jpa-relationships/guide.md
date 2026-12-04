# JPA Relationships & N+1

> **In one sentence:** map relationships with `@ManyToOne` (the **owning side**, with the foreign key) and an optional `@OneToMany(mappedBy)` mirror, make them **LAZY**, and load what each use case needs with **JOIN FETCH** or **@EntityGraph** to avoid the **N+1** problem.

## The four relationships

| Annotation | Example | Table design |
| --- | --- | --- |
| `@ManyToOne` | Many orders → one customer | FK `customer_id` in `orders` |
| `@OneToMany` | One order → many lines | The FK lives in the **child** (`order_lines.order_id`) |
| `@OneToOne` | One user → one profile | FK in one of the two tables |
| `@ManyToMany` | Categories ↔ products | A **join table** `category_product` |

## Owning side vs. inverse side

![Customer.orders with mappedBy is the inverse side; Order.customer with @JoinColumn is the owning side and writes customer_id in the orders table](owning-side.svg)

Only the **owning side** (the one with the foreign key) is used when saving. The `mappedBy` side is a convenient, read-only mirror:

```java
customer.getOrders().add(order);   // ❌ alone, saves nothing
order.setCustomer(customer);       // ✅ this writes customer_id
```

Keep both sides in sync with a helper method on the parent (`addLine`, `removeLine`).

## A typical model

Press **Play**:

```widget
{ "type": "uml", "src": "relations-uml.json" }
```

## Fetch types: LAZY by default, please

| Relationship | JPA default | Recommended |
| --- | --- | --- |
| `@ManyToOne`, `@OneToOne` | ⚠ `EAGER` | `LAZY` (set it explicitly) |
| `@OneToMany`, `@ManyToMany` | `LAZY` | `LAZY` |

A LAZY relation is filled with a **proxy** (remember the Proxy pattern): the data is loaded the first time you touch it, if the transaction is still open.

## The N+1 problem

![Left: a loop over findAll runs one query for the orders and one per customer, 101 queries in 1.8 seconds. Right: JOIN FETCH, one query in 25 ms](n-plus-1.svg)

```widget
{ "type": "flow", "src": "n-plus-1-flow.json" }
```

## The fixes

```java
// 1. JOIN FETCH in JPQL
@Query("select o from Order o join fetch o.customer where o.status = :status")
List<Order> findWithCustomerByStatus(Status status);

// 2. @EntityGraph on a derived query: same result, no JPQL
@EntityGraph(attributePaths = {"customer", "lines"})
List<Order> findByStatus(Status status);

// 3. A DTO projection: only the columns the screen needs
@Query("select new com.shop.OrderRow(o.number, c.name, o.total) from Order o join o.customer c")
List<OrderRow> findRows();
```

```yaml
# 4. Batch fetching: loads lazy proxies in groups (where id in (?, ?, … 50))
spring.jpa.properties.hibernate.default_batch_fetch_size: 50
```

> ⚠ `join fetch` of a collection + paging = Hibernate pages **in memory** (warning HHH90003004). Page the ids first, then fetch, or use batch fetching.

## Cascade and orphan removal

| Option | Use it when |
| --- | --- |
| `cascade = ALL` | The children **belong** to the parent (order → lines) |
| `orphanRemoval = true` | A child removed from the collection must be deleted |
| No cascade | The other entity lives on its own (line → product, order → customer) |

## See the SQL

```yaml
# dev only
spring.jpa.show-sql: true
logging.level.org.hibernate.SQL: debug
logging.level.org.hibernate.orm.jdbc.bind: trace     # parameter values
```

## Common mistakes

1. **EAGER** everywhere "to avoid LazyInitializationException".
2. **N+1** in loops, templates or JSON serialization of entities.
3. Turning on `open-in-view` (the default!) to hide lazy-loading errors: it runs queries from the web layer. Set `spring.jpa.open-in-view=false`.
4. Updating only the `mappedBy` side and wondering why nothing is saved.
5. `cascade = REMOVE` towards shared entities (deleting an order deletes the product 😱).
6. Bidirectional relations in `toString`/`equals`/Jackson: infinite recursion.

## Key takeaways

- The side with the **foreign key** (`@ManyToOne`) owns the relationship; `mappedBy` is a mirror.
- Make **every** relation `LAZY`; load what you need **per use case**.
- **N+1** = 1 query + 1 per element. Fix it with **JOIN FETCH**, **@EntityGraph**, **DTO projections** or **batch fetching**.
- Cascade only towards children the parent **owns**.
- Log the SQL in dev and **count queries** in tests.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
