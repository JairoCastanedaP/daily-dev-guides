# SQL esencial

> **En una frase:** SQL describe **qué** datos quieres, no cómo obtenerlos; cuatro sentencias (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) hacen casi todo, y entender el **orden lógico** de un `SELECT` explica la mayoría de sus reglas "raras".

Todos los ejemplos usan la misma tienda pequeña:

| customers | | | | orders | | | |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **id** | **name** | **city** | | **id** | **customer_id** | **total** | **status** |
| 1 | Ana | Bogotá | | 101 | 1 | 120 | PAID |
| 2 | Luis | Lima | | 102 | 2 | 45 | NEW |
| 3 | Sara | Bogotá | | 103 | 1 | 300 | PAID |
| 4 | Tom | Quito | | 104 | 3 | 80 | CANCELLED |
| | | | | 105 | 1 | 60 | NEW |
| | | | | 106 | 2 | 210 | PAID |
| | | | | 107 | NULL | 30 | NEW |

## 1. CRUD: las cuatro sentencias básicas

![INSERT crea filas, SELECT las lee, UPDATE las cambia y DELETE las elimina, parecido a POST, GET, PATCH y DELETE en una API REST; sin WHERE, UPDATE y DELETE afectan a todas las filas](crud.es.svg)

```sql
INSERT INTO orders (id, customer_id, total, status)
VALUES (108, 4, 99, 'NEW');

SELECT id, total FROM orders WHERE status = 'PAID';

UPDATE orders SET status = 'PAID' WHERE id = 105;

DELETE FROM orders WHERE id = 104;
```

> 💡 El texto va entre **comillas simples** (`'PAID'`). Las comillas dobles son para identificadores (`"order"`), no para valores.

## 2. Escribes SELECT primero, pero se ejecuta en quinto lugar

![Las cláusulas se escriben como SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT, pero la base de datos las evalúa como FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY y LIMIT](logical-order.es.svg)

Este **orden lógico** explica tres reglas que sorprenden a todo el mundo:

| Regla | Por qué |
| --- | --- |
| Un alias del `SELECT` no se puede usar en el `WHERE` | `WHERE` se ejecuta antes de que `SELECT` cree el alias |
| El alias **sí** se puede usar en `ORDER BY` | `ORDER BY` se ejecuta después de `SELECT` |
| `SUM()` no puede ir en el `WHERE` | Aún no hay grupos: usa `HAVING` |

> El optimizador puede ejecutar las cosas en otro orden físico (por ejemplo, usando un índice), pero el **resultado** siempre es como si se siguiera este orden.

## 3. Míralo ejecutarse

Elige una consulta y pulsa **Reproducir** (o ve paso a paso):

```widget
{ "type": "sql", "src": "select-steps.json" }
```

## 4. WHERE vs. HAVING

![Siete pedidos pasan por WHERE, que quita el pedido cancelado; GROUP BY forma un grupo por cliente, y HAVING SUM(total) mayor que 100 quita el grupo que solo suma 30](where-vs-having.es.svg)

```sql
SELECT customer_id,
       COUNT(*)   AS orders,
       SUM(total) AS spent
FROM orders
WHERE status <> 'CANCELLED'      -- filas
GROUP BY customer_id
HAVING SUM(total) > 100          -- grupos
ORDER BY spent DESC;
```

| Función | Devuelve | ¿Ignora NULL? |
| --- | --- | --- |
| `COUNT(*)` | Número de filas | No (cuenta todas) |
| `COUNT(col)` | Filas donde `col` no es NULL | Sí |
| `COUNT(DISTINCT col)` | Valores distintos | Sí |
| `SUM`, `AVG`, `MIN`, `MAX` | Un valor por grupo | Sí |

> ⚠️ Toda columna del `SELECT` debe estar en el `GROUP BY` o dentro de un agregado. `SELECT customer_id, status, COUNT(*) … GROUP BY customer_id` da error (en PostgreSQL y Oracle).

## 5. NULL: "desconocido", no "vacío"

- `NULL = NULL` no es verdadero; es **desconocido**. Usa `IS NULL` / `IS NOT NULL`.
- `WHERE status <> 'PAID'` **no** devuelve las filas donde `status` es NULL.
- `COALESCE(customer_id, 0)` devuelve el primer valor que no sea NULL.
- En **Oracle**, una cadena vacía `''` **es** NULL. En PostgreSQL no.

## 6. Paginar y ordenar

```sql
-- PostgreSQL
SELECT id, total FROM orders ORDER BY id LIMIT 10 OFFSET 20;

-- SQL estándar (PostgreSQL y Oracle 12c+)
SELECT id, total FROM orders ORDER BY id
OFFSET 20 ROWS FETCH FIRST 10 ROWS ONLY;
```

> ⚠️ Sin `ORDER BY`, el orden de las filas **no está garantizado**: las páginas pueden repetir o saltarse filas.

## 7. Del texto SQL a las filas

```widget
{ "type": "flow", "src": "query-journey.json" }
```

Desde Java, usa siempre **parámetros**:

```java
String sql = "SELECT id, total FROM orders WHERE status = ? AND total > ?";
try (PreparedStatement ps = connection.prepareStatement(sql)) {
    ps.setString(1, "PAID");
    ps.setBigDecimal(2, new BigDecimal("100"));
    try (ResultSet rs = ps.executeQuery()) {
        while (rs.next()) {
            System.out.println(rs.getLong("id") + " " + rs.getBigDecimal("total"));
        }
    }
}
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| `UPDATE` / `DELETE` sin `WHERE` | Prueba antes el `WHERE` con un `SELECT`; trabaja dentro de una transacción |
| `WHERE col = NULL` | `WHERE col IS NULL` |
| `SELECT *` en el código de la aplicación | Selecciona solo las columnas que necesitas |
| Concatenar valores en el texto SQL | `PreparedStatement` con `?` (¡inyección SQL!) |
| Un agregado en el `WHERE` | `HAVING` |
| Paginar sin `ORDER BY` | Ordena siempre por una columna única |
| Dinero en `FLOAT` / `double` | `NUMERIC(12,2)` / `BigDecimal` |

## Puntos clave

- SQL dice **qué**, el optimizador decide **cómo**.
- Orden lógico: **FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT**.
- **WHERE** filtra filas, **HAVING** filtra grupos.
- **NULL** significa desconocido: usa `IS NULL`.
- Nunca ejecutes `UPDATE` o `DELETE` sin revisar el `WHERE`.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
