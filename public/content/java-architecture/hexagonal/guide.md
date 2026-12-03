# Hexagonal Architecture

> **In one sentence:** put the business logic at the center, define **ports** (interfaces) for everything it needs from the outside, and connect the outside world through **adapters** that plug into those ports.

Hexagonal architecture was proposed by **Alistair Cockburn** in 2005. Its other name says it all: **Ports and Adapters**. The hexagon shape is not important. It is just a way to draw a core with several "sides" where things can be plugged in.

## The problem it solves

In the [layered architecture](/java-architecture/layered), the business layer depends on the persistence layer:

```plaintext
Controller ──► Service ──► Repository (JPA) ──► Database
                  │
                  └── business rules depend on JPA 😟
```

If you change the database, add a message queue or want to test a rule without Spring, the core of your app is affected. Hexagonal architecture **inverts** that dependency: the core does not know JPA, HTTP or Kafka. The technologies depend on the core.

## The building blocks

![Hexagonal architecture: the domain in the center, ports on the border and adapters outside](hexagon.svg)

| Concept | What it is | Java example |
| --- | --- | --- |
| **Domain** | Business entities and rules. Plain Java, no frameworks. | `Order`, `Money`, `OrderStatus` |
| **Input port** (driving port) | Interface that describes what the application **offers**: a use case. | `CreateOrderUseCase` |
| **Application service** | Implements an input port. Orchestrates the domain and calls output ports. | `CreateOrderService` |
| **Output port** (driven port) | Interface that describes what the application **needs** from the outside. | `SaveOrderPort`, `LoadCustomerPort` |
| **Driving adapter** (primary) | Something that **calls** the application. | REST controller, CLI, scheduler, test |
| **Driven adapter** (secondary) | Something the application **calls** through an output port. | JPA adapter, Kafka producer, HTTP client |

> **Memory trick:** *driving* adapters are on the **left** and **drive** (start) the action. *Driven* adapters are on the **right** and are **driven** (used) by the application.

## The dependency rule

**All dependencies point inward, toward the core.**

- The REST controller depends on the input port (`CreateOrderUseCase`).
- The JPA adapter depends on the output port (`SaveOrderPort`), because it **implements** it.
- The domain and the use cases depend on **nothing** external: no Spring, no JPA, no Jackson.

This is the **Dependency Inversion Principle** (the "D" in SOLID): the core owns the interface, and the infrastructure provides the implementation.

## See it in action

Follow a `POST /api/orders` request. Notice how it goes down the **driving** side, through the core, and up the **driven** side.

```widget
{ "type": "flow", "src": "request-flow.json" }
```

## Example: the order API, hexagonal style

### Package structure

```plaintext
com.example.shop
├── domain
│   ├── model
│   │   └── Order.java
│   └── exception
│       └── BusinessException.java
├── application
│   ├── port
│   │   ├── in
│   │   │   ├── CreateOrderUseCase.java
│   │   │   └── CreateOrderCommand.java
│   │   └── out
│   │       └── SaveOrderPort.java
│   └── service
│       └── CreateOrderService.java
└── adapter
    ├── in
    │   └── web
    │       ├── OrderController.java
    │       └── OrderResponse.java
    └── out
        └── persistence
            ├── OrderJpaEntity.java
            ├── SpringDataOrderRepository.java
            └── OrderPersistenceAdapter.java
```

### Domain: plain Java with real behavior

The domain model has **no annotations** and contains the rules. Compare it with the anemic entity of the layered example.

```java
public class Order {

    private static final BigDecimal MAX_AMOUNT = new BigDecimal("10000");

    private final Long id;
    private final Long customerId;
    private final BigDecimal amount;

    private Order(Long id, Long customerId, BigDecimal amount) {
        this.id = id;
        this.customerId = customerId;
        this.amount = amount;
    }

    /** Factory method: the rule lives inside the domain. */
    public static Order create(Long customerId, BigDecimal amount) {
        if (amount.compareTo(MAX_AMOUNT) > 0) {
            throw new BusinessException("Order amount exceeds the allowed limit");
        }
        return new Order(null, customerId, amount);
    }

    public Order withId(Long id) {
        return new Order(id, customerId, amount);
    }

    // getters...
}
```

### Ports: interfaces owned by the core

```java
// Input port: what the application offers
public interface CreateOrderUseCase {
    Order createOrder(CreateOrderCommand command);
}

public record CreateOrderCommand(Long customerId, BigDecimal amount) {}

// Output port: what the application needs
public interface SaveOrderPort {
    Order save(Order order);
}
```

### Application service: implements the use case

It only knows the domain and the ports. It does **not** know that a database exists.

```java
public class CreateOrderService implements CreateOrderUseCase {

    private final SaveOrderPort saveOrderPort;

    public CreateOrderService(SaveOrderPort saveOrderPort) {
        this.saveOrderPort = saveOrderPort;
    }

    @Override
    public Order createOrder(CreateOrderCommand command) {
        Order order = Order.create(command.customerId(), command.amount());
        return saveOrderPort.save(order);
    }
}
```

### Driving adapter: the REST controller

```java
@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final CreateOrderUseCase createOrderUseCase;   // depends on the PORT

    public OrderController(CreateOrderUseCase createOrderUseCase) {
        this.createOrderUseCase = createOrderUseCase;
    }

    @PostMapping
    public ResponseEntity<OrderResponse> create(@Valid @RequestBody CreateOrderRequest request) {
        Order order = createOrderUseCase.createOrder(
                new CreateOrderCommand(request.customerId(), request.amount()));
        return ResponseEntity.status(HttpStatus.CREATED).body(OrderResponse.from(order));
    }
}
```

### Driven adapter: persistence with JPA

The JPA entity lives **here**, in the adapter, not in the domain. The adapter translates between both models.

```java
@Component
public class OrderPersistenceAdapter implements SaveOrderPort {   // implements the PORT

    private final SpringDataOrderRepository repository;

    public OrderPersistenceAdapter(SpringDataOrderRepository repository) {
        this.repository = repository;
    }

    @Override
    public Order save(Order order) {
        OrderJpaEntity saved = repository.save(OrderJpaEntity.fromDomain(order));
        return saved.toDomain();
    }
}
```

### Wiring it together

Since the core has no Spring annotations, a configuration class creates the use case beans:

```java
@Configuration
public class BeanConfiguration {

    @Bean
    CreateOrderUseCase createOrderUseCase(SaveOrderPort saveOrderPort) {
        return new CreateOrderService(saveOrderPort);
    }
}
```

> Many teams accept `@Service` on application services to save this step. It is a pragmatic trade-off; the important part is that the **domain** stays free of frameworks.

## Testing: the big win

Because the core only depends on interfaces, you can replace the database with a simple **in-memory adapter** and test the business logic in milliseconds, without Spring or a database.

```widget
{ "type": "flow", "src": "test-flow.json" }
```

```java
class CreateOrderServiceTest {

    private final InMemoryOrderAdapter fakeRepository = new InMemoryOrderAdapter();
    private final CreateOrderUseCase useCase = new CreateOrderService(fakeRepository);

    @Test
    void createsAnOrder() {
        Order order = useCase.createOrder(new CreateOrderCommand(42L, new BigDecimal("150")));

        assertThat(order.getId()).isNotNull();
        assertThat(fakeRepository.count()).isEqualTo(1);
    }

    @Test
    void rejectsOrdersAboveTheLimit() {
        assertThatThrownBy(() ->
                useCase.createOrder(new CreateOrderCommand(42L, new BigDecimal("20000"))))
            .isInstanceOf(BusinessException.class);
    }
}
```

## Layered vs. hexagonal

| | Layered | Hexagonal |
| --- | --- | --- |
| Shape | Horizontal stack | Core + ports + adapters |
| Business logic depends on | Persistence layer | Nothing (only its own interfaces) |
| Database entity | Is the domain model | Lives in an adapter, separate from the domain |
| Change DB / add Kafka | Touches services | Add or replace an adapter |
| Unit testing the core | Needs mocks of repositories | Plain Java, fake adapters |
| Amount of code | Less | More (ports, mappers, two models) |

## Strengths

- **Business logic is isolated** and easy to read, because no technical noise surrounds it.
- **Technology can change** (database, messaging, external APIs) by writing a new adapter.
- **Fast, simple tests** of the core with fake adapters.
- **Several entry points** (REST, CLI, events, tests) reuse the same use cases.

## Weaknesses

- **More files and boilerplate:** ports, adapters, mappers and two models (domain and JPA).
- **Mapping cost:** converting between domain objects, JPA entities and DTOs.
- **Overkill for simple CRUD:** if there are almost no rules, the extra layers add little value.
- **Easy to do it "halfway"** (see common mistakes) and get the cost without the benefit.

## When to use it

- Applications with **meaningful business rules** that will live for years.
- Systems with **many integrations** (databases, queues, third-party APIs) that may change.
- Teams that want **fast unit tests** of the domain.

For a small CRUD app or a prototype, a well-organized layered architecture is usually enough.

## Common mistakes

1. Putting `@Entity`, `@Table` or Jackson annotations on the **domain** model.
2. Letting the controller call the JPA adapter directly, bypassing the input port.
3. Defining output ports in the **adapter** package instead of the core (the core must own its interfaces).
4. Returning JPA entities or DTOs from use cases instead of domain objects.
5. Creating ports that just mirror `JpaRepository` (`findAll`, `save`, `delete`…) instead of describing what the use case needs.

## Key takeaways

- The **domain** is at the center and depends on nothing external.
- **Ports** are interfaces owned by the core: *input* = what it offers, *output* = what it needs.
- **Adapters** connect technologies to ports: *driving* adapters call the app, *driven* adapters are called by it.
- All dependencies point **inward** thanks to dependency inversion.
- The reward is isolation and testability; the price is more code.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
