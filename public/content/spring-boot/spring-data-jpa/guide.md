# Spring Data JPA

> **In one sentence:** map classes to tables with **JPA entities**, declare **repository interfaces**, and let Spring Data generate the implementation, including queries **derived from method names**, while Hibernate turns it all into SQL.

## The problem

With plain JDBC, every query means opening a connection, writing SQL as a string, setting parameters, reading a `ResultSet` column by column, mapping it to an object and closing everything. Multiply by 50 queries.

## The layers

![A call to repo.findByEmail travels through Spring Data JPA, the EntityManager, Hibernate and JDBC until it becomes a SELECT in PostgreSQL](layers.svg)

| Piece | What it is |
| --- | --- |
| **JPA** (Jakarta Persistence) | The **specification**: annotations (`@Entity`, `@Id`…) and the `EntityManager` API |
| **Hibernate** | The **implementation** (ORM): generates SQL, maps rows ↔ objects, tracks changes |
| **Spring Data JPA** | Generates **repositories** on top of JPA so you rarely touch the `EntityManager` |
| **HikariCP + JDBC driver** | Connection pool and the driver that talks to the database |

`spring-boot-starter-data-jpa` + a driver + `spring.datasource.*` properties, and all of this is auto-configured.

## Entity + repository

Press **Play**:

```widget
{ "type": "uml", "src": "jpa-uml.json" }
```

## Derived queries

![The method name findByStatusAndCreatedAtAfterOrderByTotalDesc split into colored parts, each one mapped to a piece of SQL](derived-query.svg)

```java
interface OrderRepository extends JpaRepository<Order, Long> {
    Optional<Order> findByNumber(String number);
    List<Order> findByStatusIn(Collection<Status> statuses);
    List<Order> findTop10ByCustomerIdOrderByCreatedAtDesc(Long customerId);
    boolean existsByNumber(String number);
    long countByStatus(Status status);
    Page<Order> findByStatus(Status status, Pageable pageable);
}
```

| Keyword | SQL |
| --- | --- |
| `And`, `Or` | `and`, `or` |
| `Between`, `LessThan`, `After` | `between`, `<`, `>` |
| `Like`, `Containing`, `StartingWith` | `like` |
| `In`, `IsNull`, `True` | `in`, `is null`, `= true` |
| `OrderBy…Desc`, `Top10`, `First` | `order by … desc`, `limit` |

> When the name gets longer than this line, switch to `@Query`.

## @Query, projections and paging

```java
@Query("select o from Order o where o.total > :min and o.status = :status")
List<Order> bigOrders(BigDecimal min, Status status);

// Projection: only the columns the screen needs, no entity, no dirty checking
record OrderSummary(String number, BigDecimal total, Instant createdAt) { }
List<OrderSummary> findByCustomerId(Long customerId);

// Paging and sorting happen IN the database (LIMIT/OFFSET)
Page<Order> page = repo.findByStatus(PAID, PageRequest.of(0, 20, Sort.by("createdAt").descending()));
page.getContent(); page.getTotalElements(); page.getTotalPages();

// Bulk update: one SQL statement, not 10,000 entities
@Modifying
@Query("update Order o set o.status = 'EXPIRED' where o.createdAt < :limit and o.status = 'PENDING'")
int expireOld(Instant limit);
```

## The persistence context

This is what surprises most people: **entities loaded in a transaction are tracked**.

```widget
{ "type": "flow", "src": "persistence-flow.json" }
```

| State | Meaning |
| --- | --- |
| **New / transient** | `new Order()`: Hibernate doesn't know it |
| **Managed** | Loaded or saved in the current transaction: changes are saved at commit (**dirty checking**) |
| **Detached** | The transaction ended: changes are ignored, lazy relations fail |
| **Removed** | Scheduled for `DELETE` at commit |

```java
@Transactional
public void pay(Long id) {
    Order order = repo.findById(id).orElseThrow(() -> new OrderNotFoundException(id));
    order.markPaid();          // no save() needed: UPDATE at commit
}
```

## The schema: migrations, not ddl-auto

```yaml
spring:
  jpa:
    hibernate:
      ddl-auto: validate        # check entities against the schema; never 'update' in prod
    open-in-view: false         # don't keep the session open during the view (see N+1)
  flyway:
    enabled: true               # db/migration/V1__create_orders.sql, V2__add_status.sql…
```

## Common mistakes

1. `findAll()` + filtering in Java: loads the **whole table**. Filter and page in the query.
2. Returning **entities** from controllers instead of DTOs.
3. `ddl-auto=update` in production instead of **Flyway/Liquibase**.
4. Calling `save()` on managed entities "just in case" (harmless but noisy), or expecting changes to **detached** entities to be saved.
5. `@Enumerated` without `EnumType.STRING`: the ordinal breaks when someone reorders the enum.
6. `equals`/`hashCode` based on all fields (or Lombok `@Data`) on entities.

## Key takeaways

- **JPA** = the spec, **Hibernate** = the ORM, **Spring Data** = generated repositories.
- Extend `JpaRepository<Entity, Id>`: CRUD + paging for free; derived queries from **method names**.
- `@Query` for complex JPQL, **projections** for read-only screens, `Pageable` for big lists.
- Managed entities are saved automatically at commit (**dirty checking**).
- Schema with **migrations**; `ddl-auto=validate` in production.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
