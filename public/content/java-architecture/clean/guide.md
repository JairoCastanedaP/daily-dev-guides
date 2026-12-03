# Clean Architecture

> **In one sentence:** organize the code in **concentric circles**, with business rules in the center and frameworks on the outside, and let source-code dependencies point **only inward**.

Clean Architecture was described by **Robert C. Martin ("Uncle Bob")** in 2012 and later in his book *Clean Architecture* (2017). It is not a completely new idea: it **unifies** hexagonal architecture, onion architecture and similar styles under one rule.

## The circles

![Clean Architecture: four concentric circles with entities in the center](circles.svg)

| Circle (inside → outside) | Contains | Java example |
| --- | --- | --- |
| **Entities** | Enterprise business rules: the most general and stable rules. | `Order`, `Money` |
| **Use Cases** | Application business rules: what the app does, step by step. | `CreateOrderInteractor`, `OrderGateway` (interface) |
| **Interface Adapters** | Convert data between use cases and the outside world. | `OrderController`, `OrderPresenter`, `JpaOrderGateway` |
| **Frameworks & Drivers** | Tools and details: web framework, database, UI, devices. | Spring Boot, Hibernate, MySQL, React |

> **Memory trick:** the closer to the center, the **more important and the less likely to change**. Frameworks change every few years; the rule "an order cannot exceed 10,000" may live for decades.

## The Dependency Rule

This is the single most important rule:

> **Source-code dependencies can only point inward.** Nothing in an inner circle can know anything about something in an outer circle: not a class name, not a function, not a data format.

- Entities know nothing about use cases.
- Use cases know nothing about controllers, Spring, JPA or HTTP.
- When an inner circle needs something from an outer one (for example, saving data), it defines an **interface** and the outer circle implements it. This is dependency inversion again.

## Boundaries and data that crosses them

A use case has two "doors":

- **Input boundary:** an interface the controller calls (`CreateOrderInputBoundary`).
- **Output boundary:** an interface the use case calls to deliver the result (`CreateOrderOutputBoundary`), implemented by a **presenter**.

The data that crosses a boundary should be **simple data structures** (request and response models), defined in the inner circle. Never pass a JPA entity, an `HttpServletRequest` or a `ResponseEntity` inward.

## See it in action

Each colored band is a circle. Watch the request cross the boundaries, and notice the **presenter**, the part that is new compared with hexagonal architecture.

```widget
{ "type": "flow", "src": "request-flow.json" }
```

## Example: the order API, clean style

### Package structure ("screaming architecture")

Uncle Bob says the top-level structure should **scream the use cases**, not the framework. Looking at the folders, you should see *create order*, not *controllers and services*.

```plaintext
com.example.shop
├── entity
│   └── Order.java
├── usecase
│   └── createorder
│       ├── CreateOrderInputBoundary.java
│       ├── CreateOrderOutputBoundary.java
│       ├── CreateOrderRequestModel.java
│       ├── CreateOrderResponseModel.java
│       ├── CreateOrderInteractor.java
│       └── OrderGateway.java
├── adapter
│   ├── web
│   │   ├── OrderController.java
│   │   ├── OrderPresenter.java
│   │   └── OrderViewModel.java
│   └── persistence
│       ├── OrderJpaEntity.java
│       └── JpaOrderGateway.java
└── framework
    └── config
        └── UseCaseConfiguration.java
```

### Entity: enterprise business rules

```java
public class Order {

    private static final BigDecimal MAX_AMOUNT = new BigDecimal("10000");

    private final Long id;
    private final Long customerId;
    private final BigDecimal amount;

    public static Order create(Long customerId, BigDecimal amount) {
        if (amount.compareTo(MAX_AMOUNT) > 0) {
            throw new BusinessException("Order amount exceeds the allowed limit");
        }
        return new Order(null, customerId, amount);
    }

    // constructor, withId(...), getters...
}
```

### Use case: boundaries, models and the interactor

```java
// Input boundary: what the controller calls
public interface CreateOrderInputBoundary {
    void execute(CreateOrderRequestModel request);
}

// Output boundary: how the use case delivers its result
public interface CreateOrderOutputBoundary {
    void present(CreateOrderResponseModel response);
}

// Gateway: what the use case needs to store data
public interface OrderGateway {
    Order save(Order order);
}

public record CreateOrderRequestModel(Long customerId, BigDecimal amount) {}
public record CreateOrderResponseModel(Long orderId, BigDecimal amount) {}
```

```java
public class CreateOrderInteractor implements CreateOrderInputBoundary {

    private final OrderGateway gateway;
    private final CreateOrderOutputBoundary presenter;

    public CreateOrderInteractor(OrderGateway gateway, CreateOrderOutputBoundary presenter) {
        this.gateway = gateway;
        this.presenter = presenter;
    }

    @Override
    public void execute(CreateOrderRequestModel request) {
        Order order = Order.create(request.customerId(), request.amount());  // entity rules
        Order saved = gateway.save(order);                                   // through an interface
        presenter.present(new CreateOrderResponseModel(saved.getId(), saved.getAmount()));
    }
}
```

Notice: **no Spring, no JPA, no HTTP**. Only Java and the entity.

### Interface adapters: controller, presenter and gateway

```java
@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final CreateOrderInputBoundary createOrder;
    private final OrderPresenter presenter;

    // constructor...

    @PostMapping
    public ResponseEntity<OrderViewModel> create(@Valid @RequestBody CreateOrderRequest body) {
        createOrder.execute(new CreateOrderRequestModel(body.customerId(), body.amount()));
        return ResponseEntity.status(HttpStatus.CREATED).body(presenter.viewModel());
    }
}
```

```java
@Component
@RequestScope
public class OrderPresenter implements CreateOrderOutputBoundary {

    private OrderViewModel viewModel;

    @Override
    public void present(CreateOrderResponseModel response) {
        // Formatting decisions live here, not in the use case
        this.viewModel = new OrderViewModel(
                "ORD-" + response.orderId(),
                NumberFormat.getCurrencyInstance(Locale.US).format(response.amount()));
    }

    public OrderViewModel viewModel() {
        return viewModel;
    }
}
```

```java
@Component
public class JpaOrderGateway implements OrderGateway {

    private final SpringDataOrderRepository repository;

    // constructor...

    @Override
    public Order save(Order order) {
        return repository.save(OrderJpaEntity.fromDomain(order)).toDomain();
    }
}
```

> **Pragmatic note:** many teams skip the output boundary and simply **return** the response model from the interactor. It is a common and accepted simplification; the Dependency Rule is still respected.

### Enforcing the rule with a test

Rules on a diagram are easy to break. With **ArchUnit**, the build fails if an inner circle imports an outer one:

```java
@AnalyzeClasses(packages = "com.example.shop")
class DependencyRuleTest {

    @ArchTest
    static final ArchRule useCasesDoNotDependOnAdapters =
            noClasses().that().resideInAPackage("..usecase..")
                    .should().dependOnClassesThat()
                    .resideInAnyPackage("..adapter..", "..framework..", "org.springframework..");

    @ArchTest
    static final ArchRule entitiesAreIndependent =
            noClasses().that().resideInAPackage("..entity..")
                    .should().dependOnClassesThat().resideInAPackage("..usecase..");
}
```

Another option is to split the circles into **Maven or Gradle modules**: if the `usecase` module does not declare a dependency on Spring, it simply cannot import it.

## The family: layered, hexagonal and clean

![Layered, hexagonal and clean architecture side by side](family.svg)

| | Layered | Hexagonal | Clean |
| --- | --- | --- | --- |
| Author / year | Classic N-tier | Alistair Cockburn, 2005 | Robert C. Martin, 2012 |
| Shape | Stack | Hexagon with ports | Concentric circles |
| Core depends on DB? | Yes | No | No |
| Layers inside the core | — | Not prescribed | Entities + Use cases |
| Output formatting | Controller / service | Driving adapter | Presenter |
| Key idea | Separate by technical role | Ports and adapters | The Dependency Rule |

Hexagonal and clean are **cousins**: both isolate the business core and invert dependencies. Clean adds more vocabulary and structure inside the core.

## Strengths

- **Framework independence:** Spring, JPA or the UI can change without touching business rules.
- **Testability:** entities and interactors are plain Java.
- **Clear place for everything:** rules, use cases, formatting and technical details each have their circle.
- **Screaming structure:** new developers see what the system does.

## Weaknesses

- **The most ceremony of the three:** boundaries, request/response models, presenters, gateways and mappers.
- **Many small classes** per use case; it can feel heavy for simple features.
- **Easy to over-engineer:** applying every piece "by the book" to a CRUD app wastes time.

## When to use it

- Large, long-lived systems with **rich business rules**.
- Products that may need **several delivery mechanisms** (REST, CLI, batch, messaging).
- Teams that want explicit, enforceable architecture rules.

Start pragmatic: keep the Dependency Rule strictly, and add presenters or separate models only where they pay off.

## Common mistakes

1. Use cases returning `ResponseEntity` or importing Spring annotations.
2. Passing JPA entities across boundaries "because it is faster".
3. Putting formatting (currency, dates, messages for the UI) inside the interactor instead of the presenter.
4. Organizing packages by framework (`controllers`, `services`) so the architecture does not scream the use cases.
5. Drawing the circles but never **enforcing** them with modules or ArchUnit tests.

## Key takeaways

- Four circles: **Entities → Use Cases → Interface Adapters → Frameworks & Drivers**.
- **The Dependency Rule:** source-code dependencies point only inward.
- Inner circles define **interfaces** (boundaries, gateways); outer circles implement them.
- **Presenters** turn use-case output into what the view needs.
- It is the same family as hexagonal, with more structure inside the core.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
