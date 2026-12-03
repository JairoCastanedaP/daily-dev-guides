# Layered Architecture

> **In one sentence:** split the application into horizontal layers, where each layer has one responsibility and only talks to the layer directly below it.

Layered architecture (also called **N-tier architecture**) is the most common way to organize a Java backend. If you have built a Spring Boot app with `@RestController`, `@Service` and `@Repository` classes, you have already used it.

## The layers

A typical Java application has three or four layers:

| Layer | Responsibility | Typical Spring classes |
| --- | --- | --- |
| **Presentation** (or Web / API) | Receives HTTP requests, validates input, returns responses | `@RestController`, request/response DTOs |
| **Business** (or Service) | Business rules, use cases, transactions | `@Service` |
| **Persistence** (or Data Access) | Reads and writes data | `@Repository`, Spring Data JPA interfaces |
| **Database** | Stores the data | MySQL, PostgreSQL, Oracle… |

```plaintext
   HTTP request
        │
        ▼
┌──────────────────┐
│   Presentation   │  OrderController
└────────┬─────────┘
         │ calls
         ▼
┌──────────────────┐
│     Business     │  OrderService
└────────┬─────────┘
         │ calls
         ▼
┌──────────────────┐
│   Persistence    │  OrderRepository
└────────┬─────────┘
         ▼
     Database
```

## The dependency rule

The key rule is simple: **dependencies point downwards**.

- The controller knows the service, but the service **does not know** the controller.
- The service knows the repository, but the repository **does not know** the service.
- A lower layer never calls an upper layer.

There are two flavors:

- **Closed (strict) layers:** a layer can only call the layer **immediately** below it. The controller must go through the service; it cannot call the repository directly.
- **Open (relaxed) layers:** a layer can skip layers. This is faster to write but usually creates a mess over time.

> **Rule of thumb:** keep your layers closed. A controller that calls a repository directly is a common code smell.

## Example: a small order API

### Package structure

The most common approach is **package by layer**:

```plaintext
com.example.shop
├── controller
│   ├── OrderController.java
│   └── dto
│       ├── CreateOrderRequest.java
│       └── OrderResponse.java
├── service
│   └── OrderService.java
├── repository
│   └── OrderRepository.java
└── entity
    └── Order.java
```

### Presentation layer

The controller only handles HTTP concerns: input, output and status codes. It **delegates** all the business work to the service.

```java
@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    public ResponseEntity<OrderResponse> create(@Valid @RequestBody CreateOrderRequest request) {
        OrderResponse created = orderService.createOrder(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/{id}")
    public OrderResponse findById(@PathVariable Long id) {
        return orderService.findById(id);
    }
}
```

### Business layer

The service contains the **business rules** and defines the **transaction boundary**.

```java
@Service
public class OrderService {

    private static final BigDecimal MAX_ORDER_AMOUNT = new BigDecimal("10000");

    private final OrderRepository orderRepository;

    public OrderService(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    @Transactional
    public OrderResponse createOrder(CreateOrderRequest request) {
        // Business rule: an order cannot exceed the maximum amount
        if (request.amount().compareTo(MAX_ORDER_AMOUNT) > 0) {
            throw new BusinessException("Order amount exceeds the allowed limit");
        }
        Order order = new Order(request.customerId(), request.amount());
        Order saved = orderRepository.save(order);
        return OrderResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public OrderResponse findById(Long id) {
        return orderRepository.findById(id)
                .map(OrderResponse::from)
                .orElseThrow(() -> new NotFoundException("Order " + id + " not found"));
    }
}
```

### Persistence layer

With Spring Data JPA, the repository is often just an interface.

```java
public interface OrderRepository extends JpaRepository<Order, Long> {

    List<Order> findByCustomerId(Long customerId);
}
```

### DTOs vs. entities

Notice that the controller receives a `CreateOrderRequest` and returns an `OrderResponse`, **not** the JPA `Order` entity. This keeps the database model from leaking into the API contract.

```java
public record CreateOrderRequest(@NotNull Long customerId, @NotNull @Positive BigDecimal amount) {}

public record OrderResponse(Long id, Long customerId, BigDecimal amount) {
    public static OrderResponse from(Order order) {
        return new OrderResponse(order.getId(), order.getCustomerId(), order.getAmount());
    }
}
```

## Strengths

- **Easy to understand:** almost every Java developer knows it.
- **Separation of concerns:** HTTP code, business rules and data access live in different places.
- **Fast to start:** Spring Boot and most tutorials follow this structure.
- **Easy to test each layer:** you can mock the repository when testing the service.

## Weaknesses

- **The business layer depends on the persistence layer.** Your rules end up coupled to JPA, so changing the database technology affects the core of the app.
- **Anemic domain model:** entities often become data holders with getters and setters, while all the logic piles up in huge services.
- **Package by layer hides the business:** looking at the folders, you see `controller` and `service`, not *what* the application does.
- **Pass-through layers:** sometimes a service method only calls the repository without adding value ("sinkhole" anti-pattern).

> These weaknesses are exactly what **hexagonal** and **clean architecture** try to solve. Keep them in mind for the next topics.

## When to use it

- CRUD-heavy applications with simple business rules.
- Small and medium projects, prototypes and internal tools.
- Teams that need a structure everyone already understands.

Consider another style when the business rules are complex, when you need to swap infrastructure (database, messaging, external APIs) easily, or when the domain must be testable without any framework.

## Common mistakes

1. Calling a repository from a controller (skipping the business layer).
2. Putting business rules inside controllers.
3. Returning JPA entities directly from REST endpoints.
4. Putting `@Transactional` on controllers instead of services.
5. Services with thousands of lines ("god services").

## Key takeaways

- Layers are **horizontal slices** with a single responsibility each.
- Dependencies go **top-down only**.
- The **service layer** owns business rules and transactions.
- Use **DTOs** at the boundary of the presentation layer.
- It is simple and popular, but it couples business logic to infrastructure.

## Vocabulary

| Word / phrase | Meaning |
| --- | --- |
| *layer* | a horizontal level of the application with one responsibility |
| *to delegate* | to pass a task to another component |
| *boundary* | the limit or edge between two parts of a system |
| *to leak* | when details of one part escape into another part where they should not be |
| *coupling* | how much one component depends on another |
| *code smell* | a sign in the code that something may be designed badly |
| *pass-through* | something that just forwards a call without adding value |
