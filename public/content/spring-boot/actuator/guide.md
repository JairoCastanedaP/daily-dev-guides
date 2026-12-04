# Actuator & Observability

> **In one sentence:** **Actuator** gives your app production endpoints (health, metrics, info, loggers), **Micrometer** records metrics and traces in a vendor-neutral way, and together with structured **logs** they let you answer "is it working, how well, and where is it slow?".

## The problem

The app is in production. Is it up? Is it slow? Since when? Which of the five services is the slow one? Without data, every incident starts with guessing and `ssh` into servers.

## Actuator: the control panel

![Kubernetes calls /actuator/health, Prometheus scrapes /actuator/prometheus, an on-call engineer uses /actuator/loggers and the deploy pipeline reads /actuator/info](endpoints.svg)

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-actuator</artifactId>
</dependency>
<dependency>
    <groupId>io.micrometer</groupId>
    <artifactId>micrometer-registry-prometheus</artifactId>
</dependency>
```

```yaml
management:
  server:
    port: 8081                          # separate port, not exposed to the internet
  endpoints:
    web:
      exposure:
        include: health, info, prometheus, loggers   # only health is exposed by default
  endpoint:
    health:
      show-details: when-authorized
      probes:
        enabled: true                   # /health/liveness and /health/readiness
  info:
    git: { mode: simple }               # commit id in /actuator/info
```

| Endpoint | Answers |
| --- | --- |
| `/health` | Is it working? (aggregates db, disk, Redis, Kafka… indicators) |
| `/health/liveness`, `/health/readiness` | Restart me? / Send me traffic? |
| `/metrics`, `/prometheus` | Numbers: requests, latency, JVM, pool… |
| `/info` | Version, git commit, build time |
| `/loggers` | Read or **change** log levels at runtime |
| `/env`, `/configprops`, `/beans`, `/conditions` | Configuration and wiring (sensitive!) |
| `/threaddump`, `/heapdump` | Diagnostics (very sensitive!) |

## See it in action

```widget
{ "type": "http", "src": "actuator-http.json" }
```

## Liveness vs. readiness

```widget
{ "type": "flow", "src": "probes-flow.json" }
```

> **Liveness** = "am I stuck? restart me". **Readiness** = "don't send me traffic right now". External dependencies go in **readiness**, never in liveness.

## The three pillars

![Logs, metrics and traces cards, and a trace waterfall where the POST to the payment service takes 295 of the 420 ms](pillars.svg)

| Pillar | Question | In Spring Boot |
| --- | --- | --- |
| **Logs** | What happened? | SLF4J + Logback; structured JSON logs (`logging.structured.format.console=ecs`) |
| **Metrics** | How much, how often, how fast? | Micrometer → Prometheus → Grafana dashboards and alerts |
| **Traces** | Where did the time go across services? | Micrometer Tracing + OpenTelemetry → Tempo, Jaeger, Zipkin |

The **traceId** is the glue: it travels between services in the `traceparent` header and is added to every log line, so you can jump from an alert to the trace to the exact logs.

## Your own metrics

```java
@Service
class OrderService {
    private final Counter placed;
    private final Timer checkout;

    OrderService(MeterRegistry registry) {
        this.placed = Counter.builder("orders.placed").tag("channel", "web").register(registry);
        this.checkout = Timer.builder("orders.checkout").publishPercentiles(0.95, 0.99).register(registry);
    }

    Order place(PlaceOrder cmd) {
        return checkout.record(() -> {
            Order order = …;
            placed.increment();
            return order;
        });
    }
}

// Or declaratively: an aspect does it for you (see AOP)
@Observed(name = "orders.place")        // metric + span
public Order place(PlaceOrder cmd) { … }
```

| Type | Measures | Example |
| --- | --- | --- |
| **Counter** | Something that only goes up | Orders placed, payments failed |
| **Gauge** | A current value | Queue size, active connections |
| **Timer** | Durations + count | Checkout latency (p95, p99) |
| **Distribution summary** | Sizes | Order amount, payload size |

> Keep tag **cardinality low**: `status`, `uri` template, `method`. Never user ids or order ids.

## Custom health indicator

```java
@Component
class PaymentProviderHealth implements HealthIndicator {
    public Health health() {
        return provider.ping()
                ? Health.up().build()
                : Health.down().withDetail("provider", "timeout").build();
    }
}
```

## Common mistakes

1. Exposing **all** endpoints (`include: "*"`) to the internet: `env` and `heapdump` leak secrets.
2. External dependencies in the **liveness** probe: one database blip restarts every pod.
3. Watching the **average** latency instead of **p95/p99**.
4. **High-cardinality** tags (user id, full URL with ids).
5. Logs without a **traceId**, or plain text logs nobody can query.
6. Alerts on everything: alert on **symptoms users feel** (errors, latency), not on every CPU spike.

## Key takeaways

- **Actuator** = production endpoints; expose only what you need, on a **protected management port**.
- **Liveness** restarts, **readiness** routes traffic; dependencies belong in readiness.
- **Micrometer**: counters, gauges, timers; export to Prometheus; watch **percentiles**.
- **Logs + metrics + traces**, linked by the **traceId**.
- Add **business metrics** (orders placed, payments failed), not just technical ones.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
