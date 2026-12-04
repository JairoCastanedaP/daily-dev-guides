# @Transactional in Depth

> **In one sentence:** `@Transactional` makes a **proxy** open a transaction before your method and **commit** or **roll back** after it; to use it well you need to know its **rollback rules**, **propagation**, **isolation**, and the cases where the proxy **can't see** your call.

## Why transactions

Placing an order inserts the order, its lines, reserves stock and records the payment. If step 3 fails, steps 1 and 2 must disappear. A transaction makes the group **atomic**: all or nothing (the "A" in **ACID**).

## How it works: a proxy

You saw it in the **Proxy** pattern. The bean injected into your controller is a proxy:

```text
controller → [proxy: begin] → your method → [proxy: commit | rollback] → controller
```

So `@Transactional` **only works** on:
- **public** methods (not `private`, not `final`),
- of a **Spring bean** (not an object you created with `new`),
- called **from another bean** (not `this.method()`: self-invocation skips the proxy).

## Rollback rules

![Four cards: a RuntimeException rolls back; a checked IOException commits; an exception caught inside commits; rollbackFor = Exception.class rolls back](rollback-rules.svg)

```java
@Transactional                                   // rolls back on RuntimeException and Error
@Transactional(rollbackFor = Exception.class)    // also on checked exceptions
@Transactional(noRollbackFor = EmailFailed.class)
```

> **Don't swallow exceptions** in a transactional method. If you catch it, re-throw it, or the transaction commits half of the work.

## Propagation

What happens when a transactional method calls another one?

![REQUIRED: audit.log joins TX 1 and is lost on rollback. REQUIRES_NEW: TX 1 is suspended, TX 2 commits the audit row, and TX 1 rolls back alone](propagation.svg)

| Propagation | Meaning | Use |
| --- | --- | --- |
| `REQUIRED` (default) | Join the current transaction, or start one | Almost everything |
| `REQUIRES_NEW` | Suspend the current one, start a new one | Audit logs, outbox records that must survive |
| `MANDATORY` | Fail if there is no transaction | Methods that must be called inside a use case |
| `SUPPORTS` | Join if there is one, otherwise run without | Rare: read helpers |
| `NOT_SUPPORTED` / `NEVER` | Run without (or fail if there is one) | Long reports, external calls |
| `NESTED` | Savepoint inside the current transaction (JDBC only) | Partial rollback of a step |

Watch both proxies in action:

```widget
{ "type": "flow", "src": "tx-flow.json" }
```

> ⚠ With `REQUIRED`, if an inner method throws and the outer one catches it, the transaction is already **marked rollback-only**: you'll get `UnexpectedRollbackException` at commit.

## Isolation

| Level | Dirty read | Non-repeatable read | Phantom read |
| --- | --- | --- | --- |
| `READ_UNCOMMITTED` | possible | possible | possible |
| `READ_COMMITTED` (PostgreSQL, Oracle default) | – | possible | possible |
| `REPEATABLE_READ` (MySQL default) | – | – | possible* |
| `SERIALIZABLE` | – | – | – |

\* Prevented in practice by MySQL's InnoDB and PostgreSQL's implementation.

Higher isolation = fewer anomalies, but more locking/retries. Most apps keep the default and use **optimistic locking** for concurrent updates:

```java
@Entity
class Product {
    @Version private long version;     // UPDATE … WHERE id = ? AND version = ?  → OptimisticLockException if someone changed it
}
```

## Other attributes

```java
@Transactional(readOnly = true)          // queries: no dirty checking, no flush; can go to a replica
@Transactional(timeout = 5)              // seconds: fail instead of holding locks forever
```

A common pattern: `@Transactional(readOnly = true)` on the class, `@Transactional` on the write methods.

## Keep transactions short

```java
@Transactional
public Order place(PlaceOrder cmd) {
    Order order = orders.save(Order.from(cmd));
    events.publishEvent(new OrderPlaced(order.getId()));   // published now…
    return order;
}

@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
void sendConfirmation(OrderPlaced event) { … }             // …handled only if the commit succeeded
```

- **No HTTP calls, emails or file uploads** inside the transaction: they hold connections and locks, and they **can't be rolled back**.
- Do them **before** (validation, prices) or **after commit** (events, outbox).

## Common mistakes

1. **Self-invocation**: `this.save()` → no transaction.
2. `@Transactional` on **private** methods or on classes created with `new`.
3. **Swallowing exceptions** → partial commits.
4. Expecting checked exceptions to roll back.
5. `REQUIRES_NEW` everywhere: more connections, possible pool exhaustion and deadlocks.
6. Remote calls and emails **inside** the transaction.
7. `@Transactional` on controllers: the unit of work belongs in the **service**.

## Key takeaways

- A **proxy** begins, commits or rolls back: only **public** methods called **from outside** the bean.
- Rollback by default only on **unchecked** exceptions; never swallow them.
- **REQUIRED** joins, **REQUIRES_NEW** suspends and commits independently.
- Default isolation + **`@Version`** optimistic locking covers most cases.
- `readOnly` for queries; keep transactions **short**; side effects **after commit**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
