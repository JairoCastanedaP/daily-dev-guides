# IoC & Dependency Injection

> **In one sentence:** your classes **declare** what they need (usually in the constructor), and the **Spring container** creates those objects (**beans**), connects them in the right order and manages their whole life.

## The problem

```java
public class OrderController {
    private final OrderService service = new OrderService();   // and OrderService does new JdbcOrderRepository(), which does new DataSource(…)
}
```

Every class builds its own dependencies. The database URL is buried three levels down, you can't swap the payment provider without editing code, and testing the controller means connecting to a real database.

## The solution: invert the control

![Without IoC each class creates the next one with new; with IoC the container creates DataSource, then the repository, the service and the controller, injecting each one into the next](ioc.svg)

- **IoC (Inversion of Control):** *you* no longer control object creation; the **container** does.
- **DI (Dependency Injection):** the technique: dependencies arrive **from outside**, through the constructor.
- **Bean:** any object the container creates and manages.

## The structure

Press **Play** to watch the dependency graph being built:

```widget
{ "type": "uml", "src": "di-uml.json" }
```

## Declaring beans

| How | Where | Use it for |
| --- | --- | --- |
| `@Component` | On your class | Generic beans |
| `@Service` | On your class | Business logic (same as `@Component`, clearer intent) |
| `@Repository` | On your class | Data access (also translates persistence exceptions) |
| `@RestController` | On your class | Web endpoints |
| `@Bean` method | In a `@Configuration` class | Library objects or objects that need setup code |

```java
@Configuration
class AppConfig {

    @Bean
    Clock clock() {                       // a class you can't annotate
        return Clock.systemUTC();
    }

    @Bean
    RestClient ratesClient(RestClient.Builder builder) {   // parameters are injected too
        return builder.baseUrl("https://rates.example.com").build();
    }
}
```

## Three ways to inject (use the first one)

```java
// ✅ Constructor injection: final fields, explicit, testable without Spring
@Service
class OrderService {
    private final OrderRepository repo;
    private final Clock clock;

    OrderService(OrderRepository repo, Clock clock) {   // single constructor: no @Autowired needed
        this.repo = repo;
        this.clock = clock;
    }
}

// ⚠ Field injection: hidden dependencies, no final, needs reflection in tests
@Autowired private OrderRepository repo;

// 🟡 Setter injection: only for truly optional dependencies
@Autowired void setAuditLog(AuditLog log) { … }
```

> With Lombok, `@RequiredArgsConstructor` writes the constructor for all `final` fields.

## What happens at startup

```widget
{ "type": "flow", "src": "container-flow.json" }
```

Because everything is wired at startup, configuration mistakes **fail fast**: the app doesn't start, instead of failing on the first request in production.

## More than one candidate

```java
@Component @Primary                      // the default choice
class StripeGateway implements PaymentGateway { … }

@Component("paypal")
class PaypalGateway implements PaymentGateway { … }

@Service
class RefundService {
    RefundService(@Qualifier("paypal") PaymentGateway gateway) { … }   // explicit choice
}

@Service
class PaymentRouter {
    PaymentRouter(List<PaymentGateway> all) { … }                     // or receive all of them
}
```

`Map<String, PaymentGateway>` also works: the keys are the bean names. This is the **Strategy** pattern for free.

## Scopes: how many instances?

![Singleton: three callers share one instance. Prototype: each caller gets its own. Request: one instance per HTTP request](scopes.svg)

| Scope | Instances | Typical use |
| --- | --- | --- |
| `singleton` (default) | One per container | Services, repositories, controllers: almost everything |
| `prototype` | New one every time it's injected or requested | Stateful helper objects (rare) |
| `request` | One per HTTP request | Request-scoped context (web apps) |
| `session` | One per HTTP session | User session data (web apps) |

> **Singletons are shared by all threads.** Never store per-request or per-user data in their fields. Fields should be `final` dependencies.

## Life cycle hooks

```java
@Component
class RatesCache {
    @PostConstruct void warmUp()   { … }   // after injection, before use
    @PreDestroy    void flush()    { … }   // when the context closes
}
```

## Common mistakes

1. **Field injection** everywhere (`@Autowired` on private fields).
2. Calling `new` on a class that should be a bean: you get an object **without** its injections and **without** its proxies (`@Transactional` does nothing).
3. **Mutable state** in a singleton (a field with the current user or request).
4. Classes **outside the main class's package**: component scan doesn't find them.
5. **Circular dependencies** (A needs B, B needs A): Spring Boot refuses to start. Extract a third bean.
6. Injecting the concrete class instead of the interface when there are several implementations.

## Key takeaways

- **IoC**: the container creates and connects the objects; **DI**: they receive their dependencies from outside.
- Use **constructor injection** with `final` fields; one constructor needs no `@Autowired`.
- `@Component`/`@Service` for your classes; `@Bean` for library objects or custom setup.
- Several candidates → `@Primary`, `@Qualifier`, or inject a `List`/`Map`.
- Default scope is **singleton**: keep beans **stateless**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
