# Proxy

> **In one sentence:** put a **stand-in object** with the same interface in front of the real one, so you can **control access** to it: check permissions, open transactions, load it lazily, or call it over the network.

**Category:** structural · **Also known as:** Surrogate

## Why this one matters so much in Spring

You use proxies every day, probably without noticing: `@Transactional`, `@Cacheable`, `@Async`, `@PreAuthorize`, `@Retryable`, Hibernate lazy loading, Feign clients… **all of them are proxies**. Understanding the pattern explains why they work, and why they sometimes **don't**.

## The problem

Issuing an invoice saves the invoice **and** its lines. Either everything is saved, or nothing:

```java
public Invoice issue(Order order) {
    Connection c = dataSource.getConnection();
    c.setAutoCommit(false);
    try {
        Invoice invoice = invoices.save(…);
        lines.saveAll(…);
        c.commit();
        return invoice;
    } catch (RuntimeException e) {
        c.rollback();
        throw e;
    } finally {
        c.close();
    }
}
```

Now repeat that in 200 service methods, and add security checks, metrics and caching. The business logic disappears under technical code.

## The solution

Keep your class **pure**. Another object with the **same interface** stands in front of it and does the technical work **before and after** delegating the call. The client receives the proxy and can't tell the difference.

![A guard (the proxy) checks every call that enters from outside before it reaches the real service; a this.method() call inside the class skips the guard](proxy.svg)

## The structure

Press **Play**:

```widget
{ "type": "uml", "src": "proxy-uml.json" }
```

## See it in action

What actually happens when your controller calls a `@Transactional` method:

```widget
{ "type": "flow", "src": "proxy-flow.json" }
```

## Example 1: a hand-written proxy

```java
public class TransactionalInvoiceService implements InvoiceService {

    private final InvoiceService target;        // the real object
    private final TransactionManager tx;

    public Invoice issue(Order order) {
        tx.begin();
        try {
            Invoice invoice = target.issue(order);
            tx.commit();
            return invoice;
        } catch (RuntimeException e) {
            tx.rollback();
            throw e;
        }
    }
}
```

## Example 2: a dynamic proxy (how frameworks do it)

Frameworks don't write one proxy class per service: they **generate** them at runtime.

```java
InvoiceService real = new RealInvoiceService();

InvoiceService timed = (InvoiceService) Proxy.newProxyInstance(
        InvoiceService.class.getClassLoader(),
        new Class<?>[] { InvoiceService.class },
        (proxy, method, args) -> {
            long start = System.nanoTime();
            try {
                return method.invoke(real, args);           // delegate to the real object
            } finally {
                log.info("{} took {} µs", method.getName(), (System.nanoTime() - start) / 1000);
            }
        });
```

Spring Boot uses **CGLIB** by default: it generates a **subclass** of your bean at startup (`RealInvoiceService$$SpringCGLIB$$0`) and overrides the public methods.

## Example 3: Spring does it for you

```java
@Service
public class RealInvoiceService implements InvoiceService {

    @Transactional
    public Invoice issue(Order order) {          // only business logic
        Invoice invoice = invoices.save(Invoice.from(order));
        lines.saveAll(invoice.lines());
        return invoice;
    }
}
```

## The trap: self-invocation

```java
@Service
public class RealInvoiceService {

    public void issueAndNotify(Order order) {
        Invoice invoice = this.issue(order);   // ❌ 'this' is the real object, not the proxy
        this.sendEmail(invoice);               // ❌ @Async ignored: runs synchronously
    }

    @Transactional public Invoice issue(Order order) { … }
    @Async         public void sendEmail(Invoice invoice) { … }
}
```

The proxy only sees calls that **enter from outside**. A call through `this` goes straight to the real object, so **no transaction is opened** and **no async thread is used**. The same happens with **`private`** and **`final`** methods: a generated subclass can't override them.

**Fixes:** move the method to another bean and inject it; or restructure so that the annotated method is the entry point.

## Types of proxies

| Type | What it controls | In Java/Spring |
| --- | --- | --- |
| **Virtual** | Creates/loads the real object only when needed | Hibernate lazy associations, `@Lazy` beans |
| **Protection** | Who can call it | `@PreAuthorize`, `@Secured` |
| **Remote** | The real object lives on another machine | Feign clients, gRPC stubs, RMI |
| **Caching** | Returns a stored result | `@Cacheable` |
| **Smart / AOP** | Extra work around the call | `@Transactional`, `@Async`, `@Retryable`, `@Timed` |

> **`LazyInitializationException`** is a virtual proxy failing: it tried to load its data after the Hibernate session (transaction) was closed.

## Proxy vs. Decorator

Same structure (same interface + a wrapped object), different **intent**:

| | Proxy | Decorator |
| --- | --- | --- |
| Intent | **Control access** / manage the real object's life | **Add features** |
| Who creates it | Usually a framework, invisibly | Usually your code, explicitly stacked |
| Knows the real object | Often creates or locates it (lazy, remote) | Receives it in the constructor |
| Layers | Typically one | Many, in any order |

## Advantages

- **Separation of concerns:** business logic stays clean; technical concerns live in the proxy.
- **Transparent:** the client uses the same interface.
- **Lazy loading and remote access** without changing the client.
- **Centralized control:** security, transactions and caching in one place for every method.

## Disadvantages

- **Magic:** behavior you don't see in the code; it surprises newcomers.
- **Self-invocation and visibility traps** (`this`, `private`, `final`).
- **Indirection:** longer stack traces, a small performance cost.
- **Identity:** `bean.getClass()` is the proxy class, not yours.

## When to use it

- ✅ Cross-cutting **access control**: transactions, security, caching, metrics.
- ✅ **Expensive objects** that should be created or loaded only on demand.
- ✅ **Remote services** that you want to call like local objects.
- ❌ When the extra behavior is specific to one call site (just write it there).

## Common mistakes

1. Calling a `@Transactional`/`@Async`/`@Cacheable` method with `this`.
2. Annotating `private` or `final` methods.
3. Catching the exception inside the method, so the proxy never sees it and **commits** anyway.
4. Accessing lazy associations outside the transaction (`LazyInitializationException`).
5. Checking `bean instanceof RealInvoiceService` or comparing classes.

## Related patterns

- **Decorator:** same shape, adds features instead of controlling access.
- **Adapter:** provides a *different* interface; a proxy keeps the *same* one.
- **Facade:** simplifies many objects; a proxy stands in for one.

## Key takeaways

- Proxy = **same interface + controls access** to the real object.
- `@Transactional`, `@Cacheable`, `@Async`, `@PreAuthorize`, Hibernate lazy loading and Feign are **proxies**.
- Only calls that **enter through the proxy** get its behavior: beware of `this`, `private` and `final`.
- Virtual, protection, remote, caching and smart proxies solve different problems with the same idea.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
