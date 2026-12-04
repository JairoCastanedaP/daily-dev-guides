# Relaciones JPA y N+1

> **En una frase:** mapea las relaciones con `@ManyToOne` (el **lado dueño**, con la llave foránea) y un espejo opcional `@OneToMany(mappedBy)`, hazlas **LAZY**, y carga lo que cada caso de uso necesita con **JOIN FETCH** o **@EntityGraph** para evitar el problema **N+1**.

## Las cuatro relaciones

| Anotación | Ejemplo | Diseño de tablas |
| --- | --- | --- |
| `@ManyToOne` | Muchas órdenes → un cliente | FK `customer_id` en `orders` |
| `@OneToMany` | Una orden → muchas líneas | La FK vive en el **hijo** (`order_lines.order_id`) |
| `@OneToOne` | Un usuario → un perfil | FK en una de las dos tablas |
| `@ManyToMany` | Categorías ↔ productos | Una **tabla intermedia** `category_product` |

## Lado dueño vs. lado inverso

![Customer.orders con mappedBy es el lado inverso; Order.customer con @JoinColumn es el lado dueño y escribe customer_id en la tabla orders](owning-side.es.svg)

Solo el **lado dueño** (el que tiene la llave foránea) se usa al guardar. El lado `mappedBy` es un espejo cómodo y de solo lectura:

```java
customer.getOrders().add(order);   // ❌ solo, no guarda nada
order.setCustomer(customer);       // ✅ esto escribe customer_id
```

Mantén ambos lados sincronizados con un método auxiliar en el padre (`addLine`, `removeLine`).

## Un modelo típico

Presiona **Play**:

```widget
{ "type": "uml", "src": "relations-uml.json" }
```

## Tipos de fetch: LAZY por defecto, por favor

| Relación | Por defecto en JPA | Recomendado |
| --- | --- | --- |
| `@ManyToOne`, `@OneToOne` | ⚠ `EAGER` | `LAZY` (ponlo explícitamente) |
| `@OneToMany`, `@ManyToMany` | `LAZY` | `LAZY` |

Una relación LAZY se llena con un **proxy** (recuerda el patrón Proxy): los datos se cargan la primera vez que la tocas, si la transacción sigue abierta.

## El problema N+1

![Izquierda: un ciclo sobre findAll ejecuta una consulta para las órdenes y una por cliente, 101 consultas en 1,8 segundos. Derecha: JOIN FETCH, una consulta en 25 ms](n-plus-1.es.svg)

```widget
{ "type": "flow", "src": "n-plus-1-flow.json" }
```

## Las soluciones

```java
// 1. JOIN FETCH en JPQL
@Query("select o from Order o join fetch o.customer where o.status = :status")
List<Order> findWithCustomerByStatus(Status status);

// 2. @EntityGraph en una consulta derivada: el mismo resultado, sin JPQL
@EntityGraph(attributePaths = {"customer", "lines"})
List<Order> findByStatus(Status status);

// 3. Una proyección a DTO: solo las columnas que la pantalla necesita
@Query("select new com.shop.OrderRow(o.number, c.name, o.total) from Order o join o.customer c")
List<OrderRow> findRows();
```

```yaml
# 4. Batch fetching: carga los proxies perezosos en grupos (where id in (?, ?, … 50))
spring.jpa.properties.hibernate.default_batch_fetch_size: 50
```

> ⚠ `join fetch` de una colección + paginación = Hibernate pagina **en memoria** (advertencia HHH90003004). Pagina primero los ids y luego trae los datos, o usa batch fetching.

## Cascade y orphan removal

| Opción | Úsala cuando |
| --- | --- |
| `cascade = ALL` | Los hijos **pertenecen** al padre (orden → líneas) |
| `orphanRemoval = true` | Un hijo quitado de la colección debe borrarse |
| Sin cascade | La otra entidad vive por su cuenta (línea → producto, orden → cliente) |

## Ver el SQL

```yaml
# solo en dev
spring.jpa.show-sql: true
logging.level.org.hibernate.SQL: debug
logging.level.org.hibernate.orm.jdbc.bind: trace     # valores de los parámetros
```

## Errores comunes

1. **EAGER** en todas partes "para evitar la LazyInitializationException".
2. **N+1** en ciclos, plantillas o en la serialización JSON de entidades.
3. Dejar activado `open-in-view` (¡el valor por defecto!) para ocultar errores de carga perezosa: ejecuta consultas desde la capa web. Pon `spring.jpa.open-in-view=false`.
4. Actualizar solo el lado `mappedBy` y preguntarse por qué no se guarda nada.
5. `cascade = REMOVE` hacia entidades compartidas (borrar una orden borra el producto 😱).
6. Relaciones bidireccionales en `toString`/`equals`/Jackson: recursión infinita.

## Puntos clave

- El lado con la **llave foránea** (`@ManyToOne`) es dueño de la relación; `mappedBy` es un espejo.
- Haz **todas** las relaciones `LAZY`; carga lo que necesitas **por caso de uso**.
- **N+1** = 1 consulta + 1 por elemento. Soluciónalo con **JOIN FETCH**, **@EntityGraph**, **proyecciones a DTO** o **batch fetching**.
- Usa cascade solo hacia hijos que el padre **posee**.
- Registra el SQL en dev y **cuenta las consultas** en las pruebas.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
