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

## From theory to infrastructure

Diagrams with boxes called "service A" are easy to understand, but where do those services actually **run**? Here is a realistic **on-premise** deployment, very common in banks, insurance companies and government: microservices packaged as WAR files, running on a **WebLogic cluster** behind an **F5 load balancer**, with an **Oracle** database. All IPs are example values.

![On-premise infrastructure with load balancer, API gateway, WebLogic cluster, Oracle and Kafka](infrastructure.svg)

### How to read it

- **Network zones and firewalls:** the **DMZ** is the only zone reachable from the Internet. The **App zone** hosts the application servers, and the **Data zone** hosts databases and brokers. Firewalls (FW) only open the ports that are strictly needed.
- **Load balancer (F5 BIG-IP):** exposes one **VIP** (virtual IP), terminates TLS and forwards traffic to the gateway.
- **API Gateway:** routes `/api/orders/**` and `/api/customers/**` to the right instances.
- **WebLogic domain:** the unit of administration.
  - **AdminServer** (`:7001`): console and configuration. It does **not** serve business traffic.
  - **Cluster** `ms_cluster`: a group of managed servers that share configuration and deployments.
  - **Managed servers:** each one is a **JVM** with its own port. `ms_orders_1` (`:8001`) runs `order-service.war`, and `ms_customers_1` (`:8002`) runs `customer-service.war`.
  - **Node Manager** (`:5556`): an agent on each machine that starts, stops and **restarts** managed servers.
- **Two nodes, two instances of each service:** if `appnode01` fails, `appnode02` keeps serving. That is **high availability**.
- **Oracle Database 19c:** one container database (CDB) with a **pluggable database (PDB) per service**. This keeps "database per service" without paying for a separate server for each service.
- **Kafka:** three brokers, so events survive the loss of one broker.

### Host inventory

| Host | IP | Role | Ports |
| --- | --- | --- | --- |
| `lb-f5-01` | `10.10.0.10` (VIP) | F5 BIG-IP load balancer | 443 |
| `gw01` | `10.20.1.10` | Spring Cloud Gateway | 8080 |
| `wls-admin` | `10.20.1.5` | WebLogic AdminServer | 7001 |
| `appnode01` | `10.20.1.21` | `ms_orders_1`, `ms_customers_1`, Node Manager | 8001, 8002, 5556 |
| `appnode02` | `10.20.1.22` | `ms_orders_2`, `ms_customers_2`, Node Manager | 8001, 8002, 5556 |
| `dbora01` | `10.30.1.50` | Oracle Database 19c (19.22): `ORDERSPDB`, `CUSTPDB` | 1521 |
| `kafka01-03` | `10.30.1.61`–`63` | Kafka brokers | 9092 |

### Firewall rules

| Source | Destination | Port | Why |
| --- | --- | --- | --- |
| Internet | `10.10.0.10` | 443 | Users (HTTPS) |
| `10.10.0.0/24` (F5) | `10.20.1.10` | 8080 | API traffic to the gateway |
| `10.20.1.10` (gateway) | `10.20.1.21`–`22` | 8001, 8002 | Gateway to the microservices |
| `10.20.1.21`–`22` | `10.30.1.50` | 1521 | JDBC to Oracle |
| `10.20.1.21`–`22` | `10.30.1.61`–`63` | 9092 | Publish and consume events |
| Admin network | `10.20.1.5` | 7001 | WebLogic console |
| *Anything else* | — | — | **Denied** |

### Follow a request through the infrastructure

```widget
{ "type": "flow", "src": "infra-flow.json" }
```

### The configuration that connects the pieces

**1. Gateway → instances.** Without Eureka, the gateway can use a static list of instances (Spring Cloud `SimpleDiscoveryClient`):

```yaml
# api-gateway: application.yml
spring:
  cloud:
    discovery:
      client:
        simple:
          instances:
            order-service:
              - uri: http://10.20.1.21:8001
              - uri: http://10.20.1.22:8001
            customer-service:
              - uri: http://10.20.1.21:8002
              - uri: http://10.20.1.22:8002
```

**2. WebLogic data source → Oracle.** The connection pool is defined in WebLogic (console or WLST) and targeted to the cluster:

```plaintext
Name ............ OrdersDS
JNDI name ....... jdbc/OrdersDS
URL ............. jdbc:oracle:thin:@//10.30.1.50:1521/ORDERSPDB
Driver .......... oracle.jdbc.OracleDriver
User ............ ORDERS_APP
Capacity ........ initial 5 · max 30
Targets ......... ms_cluster
```

The service does not know the IP or the password; it only looks up the JNDI name:

```properties
# order-service: application.properties
spring.datasource.jndi-name=jdbc/OrdersDS
```

**3. Spring Boot as a WAR on WebLogic:**

```java
@SpringBootApplication
public class OrderServiceApplication extends SpringBootServletInitializer {

    public static void main(String[] args) {
        SpringApplication.run(OrderServiceApplication.class, args);
    }
}
```

Set `<packaging>war</packaging>` in the `pom.xml` and mark the embedded Tomcat as `provided`, because WebLogic is the server now.

> **Version check:** Spring Boot 3 uses the `jakarta.*` namespace (Jakarta EE 9+), so it needs **WebLogic 15.1.1 or later**. On WebLogic 12c or 14c (`javax.*`) you must stay on Spring Boot 2.7.

### The same picture in Kubernetes

| On-premise (WebLogic) | Kubernetes |
| --- | --- |
| F5 + VIP | Cloud load balancer + Ingress |
| AdminServer | Control plane (API server) |
| Node `appnode01` | Worker node |
| Managed server `ms_orders_1` | Pod |
| Cluster with 2 managed servers | Deployment with `replicas: 2` |
| Node Manager restarts a server | kubelet restarts a container (liveness probe) |
| Static instance list in the gateway | Service with DNS: `order-service.shop.svc` |
| JDBC data source (JNDI) | Secret + ConfigMap + HikariCP |

The concepts stay the same: **entry point, routing, several instances per service, health checks, a database per service**. Only the tools change.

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
