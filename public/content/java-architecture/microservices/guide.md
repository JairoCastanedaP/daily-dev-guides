# Microservices

> **In one sentence:** build the system as a set of **small services**, each one owning a **business capability and its own data**, that are **deployed independently** and talk to each other over the network.

The term became popular around 2014 thanks to **James Lewis and Martin Fowler**. Netflix, Amazon and Uber made it famous, and the Spring ecosystem (Spring Boot + Spring Cloud) made it common in the Java world.

> **Important:** layered, hexagonal and clean architecture describe how to organize the code **inside** one application. Microservices describe how to **split the whole system** into several applications. You can (and should) use hexagonal or clean architecture **inside** each microservice.

## Monolith vs. microservices

![A monolith with one database next to independent microservices, each with its own database](monolith-vs-micro.svg)

| | Monolith | Microservices |
| --- | --- | --- |
| Deployment | One unit: everything is deployed together | Each service is deployed on its own |
| Database | Usually one shared database | One database **per service** |
| Scaling | Scale the whole app | Scale only the service that needs it |
| Communication | In-process method calls | Network calls (HTTP, messaging) |
| Failure | A bug can bring everything down | Failures can be isolated (if you design for it) |
| Complexity | In the code | In the infrastructure and the network |

## Key characteristics

- **Organized around business capabilities:** `order-service`, `payment-service`, `inventory-service`, not `database-service` or `frontend-service`. In DDD terms, each service usually matches a **bounded context**.
- **Database per service:** a service never reads another service's tables. It asks through an API or listens to events.
- **Independent deployment:** you can release `payment-service` on Tuesday without touching the others.
- **Smart endpoints, dumb pipes:** the logic lives in the services; the network (HTTP, Kafka) only transports messages.
- **Design for failure:** any remote call can be slow or fail, so services use timeouts, retries and circuit breakers.
- **Decentralized ownership:** each team owns its services end to end ("you build it, you run it").

## How services communicate

| | Synchronous | Asynchronous |
| --- | --- | --- |
| How | REST, gRPC | Events or messages through a broker |
| Java tools | `RestClient`, OpenFeign, gRPC-Java | Spring Kafka, Spring AMQP (RabbitMQ) |
| The caller… | waits for the answer | publishes and continues |
| Coupling | Temporal: both must be up | Low: the consumer can be down and catch up later |
| Consistency | Immediate | **Eventual** |
| Good for | Queries that need an answer now | Notifying that something happened |

## See it in action: placing an order

Each band is a part of the platform. Watch one **synchronous** call (to check the customer) and then **asynchronous** events that other services consume later.

```widget
{ "type": "flow", "src": "request-flow.json" }
```

## Example: an order platform with Spring

### Repository structure

```plaintext
shop-platform
├── api-gateway             ← Spring Cloud Gateway
├── order-service           ← own PostgreSQL, hexagonal inside
├── customer-service        ← own PostgreSQL
├── inventory-service       ← own PostgreSQL
├── notification-service    ← no database
└── docker-compose.yml      ← Kafka, databases, Zipkin
```

### API Gateway: one entry point

```yaml
# api-gateway/src/main/resources/application.yml
# (the exact property prefix depends on your Spring Cloud version)
spring:
  cloud:
    gateway:
      routes:
        - id: orders
          uri: lb://order-service        # "lb" = resolved by service discovery
          predicates:
            - Path=/api/orders/**
        - id: customers
          uri: lb://customer-service
          predicates:
            - Path=/api/customers/**
```

### Synchronous call with a circuit breaker

`order-service` asks `customer-service` if the customer can buy. If `customer-service` is down, **Resilience4j** opens the circuit and returns a fallback instead of waiting forever.

```java
@Component
public class CustomerClient {

    private final RestClient restClient;

    public CustomerClient(RestClient.Builder loadBalancedBuilder) {
        this.restClient = loadBalancedBuilder.baseUrl("http://customer-service").build();
    }

    @CircuitBreaker(name = "customers", fallbackMethod = "unknownStatus")
    public CustomerStatus statusOf(Long customerId) {
        return restClient.get()
                .uri("/api/customers/{id}/status", customerId)
                .retrieve()
                .body(CustomerStatus.class);
    }

    private CustomerStatus unknownStatus(Long customerId, Throwable error) {
        return CustomerStatus.UNKNOWN;   // degrade gracefully
    }
}
```

### Publishing an event

```java
public record OrderCreatedEvent(Long orderId, Long customerId, BigDecimal amount) {}
```

```java
@Service
public class PlaceOrderService {

    private final CustomerClient customers;
    private final OrderRepository orders;
    private final KafkaTemplate<String, OrderCreatedEvent> kafka;

    // constructor...

    @Transactional
    public Order placeOrder(PlaceOrderCommand command) {
        if (customers.statusOf(command.customerId()) != CustomerStatus.ACTIVE) {
            throw new BusinessException("Customer cannot place orders");
        }
        Order order = orders.save(Order.pending(command.customerId(), command.amount()));

        kafka.send("order-events", order.getId().toString(),
                new OrderCreatedEvent(order.getId(), order.getCustomerId(), order.getAmount()));
        return order;
    }
}
```

> **Watch out (dual write):** saving to the database and sending to Kafka are two different systems. If the app crashes between both, they get out of sync. The **Transactional Outbox** pattern fixes this: save the event in an `outbox` table in the same transaction, and publish it from there.

### Consuming the event in another service

```java
@Component
public class OrderEventsListener {

    private final ReserveStockUseCase reserveStock;

    // constructor...

    @KafkaListener(topics = "order-events", groupId = "inventory-service")
    public void on(OrderCreatedEvent event) {
        reserveStock.reserveFor(event.orderId(), event.amount());
    }
}
```

`inventory-service` does not call `order-service`, and `order-service` does not know who listens. That is **loose coupling**.

## Transactions across services: the Saga pattern

With one database per service there is no single transaction. A **saga** is a sequence of **local transactions**; if one step fails, the previous ones are undone with **compensating actions**.

```widget
{ "type": "flow", "src": "saga-flow.json" }
```

There are two styles:

- **Choreography** (the animation above): each service reacts to events and publishes new ones. Simple, but the flow is spread across services.
- **Orchestration:** a central orchestrator tells each service what to do next. Easier to follow, but it is one more component.

## Essential patterns and tools

| Problem | Pattern | Java / Spring tool |
| --- | --- | --- |
| One entry point, auth, routing | API Gateway | Spring Cloud Gateway |
| Where is each service? | Service discovery | Eureka, Kubernetes DNS |
| A dependency is failing | Circuit breaker, retry, timeout | Resilience4j |
| Transaction across services | Saga | Kafka events, Axon, Temporal |
| DB + message consistency | Transactional Outbox | Debezium, Spring Modulith events |
| Follow a request across services | Distributed tracing | Micrometer Tracing + Zipkin / Jaeger |
| Configuration per environment | Centralized config | Spring Cloud Config, Kubernetes ConfigMaps |
| Migrate from a monolith step by step | Strangler fig | Gateway routes |

## Strengths

- **Independent deployment** and faster releases per team.
- **Independent scaling:** give more instances only to the busy service.
- **Fault isolation:** a failure in notifications does not stop orders (if designed well).
- **Technology freedom:** each service can choose its stack.
- **Team autonomy:** small teams own small services.

## Weaknesses

- **Distributed system complexity:** network latency, partial failures, retries, duplicated messages.
- **Data consistency is harder:** eventual consistency, sagas, outbox.
- **Operational cost:** many deployments, databases, pipelines, dashboards and alerts.
- **Harder testing and debugging:** you need contract tests and distributed tracing.
- **Wrong boundaries are expensive:** moving logic between services is much harder than between packages.

## When to use it

- **Several teams** working on the same product who block each other in a monolith.
- Parts of the system with **very different load** or availability needs.
- An organization with **mature DevOps**: CI/CD, containers, monitoring.

For a new product or a small team, start with a **modular monolith**: one deployable application with clear internal modules (each one hexagonal or clean). Split a module into a service only when there is a real reason.

## Common mistakes

1. **Shared database:** two services reading and writing the same tables.
2. **Distributed monolith:** services that must always be deployed together because of shared code, shared DB or long chains of synchronous calls.
3. **Too fine-grained ("nanoservices"):** one service per entity or per CRUD operation.
4. **Ignoring failures:** no timeouts, no circuit breakers, no idempotent consumers.
5. **No observability:** without tracing and centralized logs, finding a bug becomes a hunt across ten services.

## Key takeaways

- Microservices split the **system**; layered, hexagonal or clean organize the code **inside** each service.
- Each service owns **one business capability and its own data**, and is deployed independently.
- Use **synchronous** calls when you need an answer now and **events** to tell others something happened.
- Without a shared transaction, use **sagas** with compensating actions and the **outbox** pattern.
- Microservices trade code complexity for **operational complexity**; start with a modular monolith when in doubt.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
