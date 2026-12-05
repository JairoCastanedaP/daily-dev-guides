# SQL Essentials

> **In one sentence:** SQL describes **what** data you want, not how to get it; four statements (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) do almost everything, and understanding the **logical order** of a `SELECT` explains most of its "strange" rules.

All the examples use the same small shop:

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

## 1. CRUD: the four basic statements

![INSERT creates rows, SELECT reads them, UPDATE changes them and DELETE removes them, similar to POST, GET, PATCH and DELETE in a REST API; without a WHERE, UPDATE and DELETE affect every row](crud.svg)

```sql
INSERT INTO orders (id, customer_id, total, status)
VALUES (108, 4, 99, 'NEW');

SELECT id, total FROM orders WHERE status = 'PAID';

UPDATE orders SET status = 'PAID' WHERE id = 105;

DELETE FROM orders WHERE id = 104;
```

> 💡 Text goes in **single quotes** (`'PAID'`). Double quotes are for identifiers (`"order"`), not for values.

## 2. You write SELECT first, but it runs fifth

![The clauses are written as SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT, but the database evaluates them as FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY and LIMIT](logical-order.svg)

This **logical order** explains three rules that surprise everyone:

| Rule | Why |
| --- | --- |
| A `SELECT` alias can't be used in `WHERE` | `WHERE` runs before `SELECT` creates the alias |
| The alias **can** be used in `ORDER BY` | `ORDER BY` runs after `SELECT` |
| `SUM()` can't go in `WHERE` | There are no groups yet: use `HAVING` |

> The optimizer can execute things in a different physical order (for example, using an index), but the **result** is always as if this order was followed.

## 3. Watch it run

Choose a query and press **Play** (or go step by step):

```widget
{ "type": "sql", "src": "select-steps.json" }
```

## 4. WHERE vs. HAVING

![Seven orders go through WHERE, which removes the cancelled order; GROUP BY makes one group per customer, and HAVING SUM(total) greater than 100 removes the group with only 30](where-vs-having.svg)

```sql
SELECT customer_id,
       COUNT(*)   AS orders,
       SUM(total) AS spent
FROM orders
WHERE status <> 'CANCELLED'      -- rows
GROUP BY customer_id
HAVING SUM(total) > 100          -- groups
ORDER BY spent DESC;
```

| Function | Returns | Ignores NULL? |
| --- | --- | --- |
| `COUNT(*)` | Number of rows | No (counts every row) |
| `COUNT(col)` | Rows where `col` is not NULL | Yes |
| `COUNT(DISTINCT col)` | Different values | Yes |
| `SUM`, `AVG`, `MIN`, `MAX` | One value per group | Yes |

> ⚠️ Every column in the `SELECT` must be in the `GROUP BY` or inside an aggregate. `SELECT customer_id, status, COUNT(*) … GROUP BY customer_id` is an error (in PostgreSQL and Oracle).

## 5. NULL: "unknown", not "empty"

- `NULL = NULL` is not true; it's **unknown**. Use `IS NULL` / `IS NOT NULL`.
- `WHERE status <> 'PAID'` does **not** return rows where `status` is NULL.
- `COALESCE(customer_id, 0)` returns the first value that is not NULL.
- In **Oracle**, an empty string `''` **is** NULL. In PostgreSQL it isn't.

## 6. Paging and sorting

```sql
-- PostgreSQL
SELECT id, total FROM orders ORDER BY id LIMIT 10 OFFSET 20;

-- Standard SQL (PostgreSQL and Oracle 12c+)
SELECT id, total FROM orders ORDER BY id
OFFSET 20 ROWS FETCH FIRST 10 ROWS ONLY;
```

> ⚠️ Without `ORDER BY`, the order of the rows is **not guaranteed**: pages can repeat or skip rows.

## 7. From SQL text to rows

```widget
{ "type": "flow", "src": "query-journey.json" }
```

From Java, always use **parameters**:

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

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| `UPDATE` / `DELETE` without `WHERE` | Test the `WHERE` with a `SELECT` first; work inside a transaction |
| `WHERE col = NULL` | `WHERE col IS NULL` |
| `SELECT *` in application code | Select only the columns you need |
| Concatenating values into the SQL string | `PreparedStatement` with `?` (SQL injection!) |
| Aggregate in `WHERE` | `HAVING` |
| Paging without `ORDER BY` | Always sort by a unique column |
| Money in `FLOAT` / `double` | `NUMERIC(12,2)` / `BigDecimal` |

## Key takeaways

- SQL says **what**, the optimizer decides **how**.
- Logical order: **FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT**.
- **WHERE** filters rows, **HAVING** filters groups.
- **NULL** means unknown: use `IS NULL`.
- Never run `UPDATE` or `DELETE` without checking the `WHERE`.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
