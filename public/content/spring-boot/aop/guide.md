# Aspect-Oriented Programming

> **In one sentence:** **AOP** moves **cross-cutting concerns** (logging, metrics, security, transactions) out of your business code into **aspects**: a **pointcut** says *where* to apply them, an **advice** says *what* to do, and Spring weaves them in with **proxies**.

## The problem

![Without AOP, each of three services contains its own log, auth, tx and metrics code above a small business part; with AOP the services contain only business code and four aspect bands cross all of them](cross-cutting.svg)

Some code is needed **everywhere** but is not the **purpose** of any class. Copy it into every method and:
- the business logic gets buried,
- a change (new log format, new metric) means editing 200 methods,
- someone will forget it in method 201.

## The vocabulary

| Term | Meaning | Example |
| --- | --- | --- |
| **Aspect** | A class with a cross-cutting concern | `TimingAspect` |
| **Join point** | A point in the execution where an aspect can run (in Spring: a method call) | `orderService.placeOrder(cmd)` |
| **Pointcut** | An expression that selects join points: **where** | `@annotation(Timed)` |
| **Advice** | The code that runs there: **what** and **when** | `@Around` that times the call |
| **Weaving** | Combining aspects with your code | Spring: runtime proxies |

## The structure

Press **Play** to build a `@Timed` aspect step by step:

```widget
{ "type": "uml", "src": "aop-uml.json" }
```

## Advice types

![A timeline around placeOrder(): @Before runs first, @AfterReturning on success, @AfterThrowing on an exception, @After always, and @Around wraps the whole call](advice-types.svg)

```java
@Aspect
@Component
class AuditAspect {

    @Before("@annotation(audited)")
    void before(JoinPoint jp, Audited audited) {
        log.info("{} called {}", currentUser(), jp.getSignature().toShortString());
    }

    @AfterReturning(pointcut = "@annotation(Audited)", returning = "result")
    void ok(Object result) { … }

    @AfterThrowing(pointcut = "@annotation(Audited)", throwing = "ex")
    void failed(Exception ex) { … }
}
```

| Advice | Runs | Can change the result? |
| --- | --- | --- |
| `@Before` | Before the method | No (but can throw to block it) |
| `@AfterReturning` | After a normal return | No (can read it) |
| `@AfterThrowing` | After an exception | No (can read it) |
| `@After` | Always, like `finally` | No |
| `@Around` | Wraps the call: you call `proceed()` | **Yes**: the most powerful, use with care |

## See it in action

```widget
{ "type": "flow", "src": "aop-flow.json" }
```

## Pointcut expressions

```java
@Around("@annotation(com.shop.Timed)")                     // methods with an annotation ✅ explicit
@Around("within(@org.springframework.stereotype.Service *)") // every method of every @Service
@Around("execution(* com.shop.orders..*Service.*(..))")    // by package / name pattern
@Around("bean(*Controller)")                                // by bean name

@Pointcut("execution(public * com.shop..*Service.*(..))")  // reusable named pointcut
void services() { }
@Around("services() && !@annotation(NoMetrics)")
```

> Prefer **custom annotations**: whoever reads the method sees `@Timed` and knows something happens.

## You already use AOP every day

| Annotation | Aspect behind it |
| --- | --- |
| `@Transactional` | Begin / commit / rollback |
| `@Cacheable` | Return the cached value or call and store |
| `@Async` | Run the method in another thread |
| `@PreAuthorize` | Check permissions before the call |
| `@Retryable`, `@CircuitBreaker` | Retry / fail fast |
| `@Timed`, `@Observed` (Micrometer) | Metrics and traces |

So they all share the **proxy rules**: Spring beans only, **public** methods, **no self-invocation**. If you need aspects on non-Spring objects or private methods, **AspectJ** weaving (compile time or load time) removes these limits.

## Ordering

```java
@Aspect @Component @Order(1)  class SecurityAspect { … }   // outermost: runs first
@Aspect @Component @Order(10) class TimingAspect { … }
```

## Common mistakes

1. An `@Around` that **forgets `proceed()`**: the method silently never runs.
2. **Too-broad pointcuts** (`execution(* *(..))`): slow startup and surprising behavior.
3. **Business rules in aspects**: invisible logic nobody can find.
4. Expecting aspects on **self-invocation**, private methods or objects created with `new`.
5. Swallowing exceptions in an advice.

## Key takeaways

- AOP isolates **cross-cutting concerns**: write once, apply by **pointcut**.
- **Aspect** = **pointcut** (where) + **advice** (what/when).
- `@Around` is the most powerful: always call **`proceed()`**.
- `@Transactional`, `@Cacheable`, `@Async`, `@PreAuthorize`… are all **aspects on proxies**.
- Use aspects for **technical** concerns; keep **business rules** visible.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
