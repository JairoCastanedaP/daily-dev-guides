# Spring Data JPA

> **En una frase:** mapea clases a tablas con **entidades JPA**, declara **interfaces de repositorio** y deja que Spring Data genere la implementación, incluidas las consultas **derivadas del nombre de los métodos**, mientras Hibernate convierte todo en SQL.

## El problema

Con JDBC puro, cada consulta implica abrir una conexión, escribir SQL como texto, asignar parámetros, leer un `ResultSet` columna por columna, mapearlo a un objeto y cerrar todo. Multiplícalo por 50 consultas.

## Las capas

![Una llamada a repo.findByEmail pasa por Spring Data JPA, el EntityManager, Hibernate y JDBC hasta convertirse en un SELECT en PostgreSQL](layers.es.svg)

| Pieza | Qué es |
| --- | --- |
| **JPA** (Jakarta Persistence) | La **especificación**: anotaciones (`@Entity`, `@Id`…) y la API `EntityManager` |
| **Hibernate** | La **implementación** (ORM): genera SQL, mapea filas ↔ objetos, rastrea cambios |
| **Spring Data JPA** | Genera **repositorios** encima de JPA para que casi nunca toques el `EntityManager` |
| **HikariCP + driver JDBC** | El pool de conexiones y el driver que habla con la base de datos |

`spring-boot-starter-data-jpa` + un driver + propiedades `spring.datasource.*`, y todo esto se auto-configura.

## Entidad + repositorio

Presiona **Play**:

```widget
{ "type": "uml", "src": "jpa-uml.json" }
```

## Consultas derivadas

![El nombre del método findByStatusAndCreatedAtAfterOrderByTotalDesc dividido en partes de colores, cada una mapeada a un trozo de SQL](derived-query.es.svg)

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

| Palabra clave | SQL |
| --- | --- |
| `And`, `Or` | `and`, `or` |
| `Between`, `LessThan`, `After` | `between`, `<`, `>` |
| `Like`, `Containing`, `StartingWith` | `like` |
| `In`, `IsNull`, `True` | `in`, `is null`, `= true` |
| `OrderBy…Desc`, `Top10`, `First` | `order by … desc`, `limit` |

> Cuando el nombre se vuelve más largo que esta línea, cambia a `@Query`.

## @Query, proyecciones y paginación

```java
@Query("select o from Order o where o.total > :min and o.status = :status")
List<Order> bigOrders(BigDecimal min, Status status);

// Proyección: solo las columnas que la pantalla necesita, sin entidad, sin dirty checking
record OrderSummary(String number, BigDecimal total, Instant createdAt) { }
List<OrderSummary> findByCustomerId(Long customerId);

// La paginación y el orden ocurren EN la base de datos (LIMIT/OFFSET)
Page<Order> page = repo.findByStatus(PAID, PageRequest.of(0, 20, Sort.by("createdAt").descending()));
page.getContent(); page.getTotalElements(); page.getTotalPages();

// Actualización masiva: una sentencia SQL, no 10.000 entidades
@Modifying
@Query("update Order o set o.status = 'EXPIRED' where o.createdAt < :limit and o.status = 'PENDING'")
int expireOld(Instant limit);
```

## El contexto de persistencia

Esto es lo que más sorprende: **las entidades cargadas en una transacción se rastrean**.

```widget
{ "type": "flow", "src": "persistence-flow.json" }
```

| Estado | Significado |
| --- | --- |
| **Nueva / transient** | `new Order()`: Hibernate no la conoce |
| **Gestionada (managed)** | Cargada o guardada en la transacción actual: los cambios se guardan al hacer commit (**dirty checking**) |
| **Desconectada (detached)** | La transacción terminó: los cambios se ignoran, las relaciones perezosas fallan |
| **Eliminada (removed)** | Programada para `DELETE` al hacer commit |

```java
@Transactional
public void pay(Long id) {
    Order order = repo.findById(id).orElseThrow(() -> new OrderNotFoundException(id));
    order.markPaid();          // no hace falta save(): UPDATE al hacer commit
}
```

## El esquema: migraciones, no ddl-auto

```yaml
spring:
  jpa:
    hibernate:
      ddl-auto: validate        # verifica las entidades contra el esquema; nunca 'update' en prod
    open-in-view: false         # no mantener la sesión abierta durante la vista (ver N+1)
  flyway:
    enabled: true               # db/migration/V1__create_orders.sql, V2__add_status.sql…
```

## Errores comunes

1. `findAll()` + filtrar en Java: carga **toda la tabla**. Filtra y pagina en la consulta.
2. Devolver **entidades** desde los controladores en lugar de DTOs.
3. `ddl-auto=update` en producción en lugar de **Flyway/Liquibase**.
4. Llamar a `save()` sobre entidades gestionadas "por si acaso" (inofensivo pero ruidoso), o esperar que se guarden cambios en entidades **desconectadas**.
5. `@Enumerated` sin `EnumType.STRING`: el ordinal se rompe cuando alguien reordena el enum.
6. `equals`/`hashCode` basados en todos los campos (o `@Data` de Lombok) en las entidades.

## Puntos clave

- **JPA** = la especificación, **Hibernate** = el ORM, **Spring Data** = repositorios generados.
- Extiende `JpaRepository<Entidad, Id>`: CRUD + paginación gratis; consultas derivadas de los **nombres de los métodos**.
- `@Query` para JPQL complejo, **proyecciones** para pantallas de solo lectura, `Pageable` para listas grandes.
- Las entidades gestionadas se guardan automáticamente al hacer commit (**dirty checking**).
- El esquema con **migraciones**; `ddl-auto=validate` en producción.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
