# Actuator y observabilidad

> **En una frase:** **Actuator** le da a tu app endpoints de producción (health, metrics, info, loggers), **Micrometer** registra métricas y trazas de forma neutral al proveedor, y junto con **logs** estructurados te permiten responder "¿funciona, qué tan bien, y dónde está lento?".

## El problema

La app está en producción. ¿Está arriba? ¿Está lenta? ¿Desde cuándo? ¿Cuál de los cinco servicios es el lento? Sin datos, cada incidente empieza adivinando y entrando por `ssh` a los servidores.

## Actuator: el panel de control

![Kubernetes llama a /actuator/health, Prometheus consulta /actuator/prometheus, un ingeniero de guardia usa /actuator/loggers y el pipeline de despliegue lee /actuator/info](endpoints.es.svg)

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
    port: 8081                          # puerto separado, no expuesto a internet
  endpoints:
    web:
      exposure:
        include: health, info, prometheus, loggers   # por defecto solo se expone health
  endpoint:
    health:
      show-details: when-authorized
      probes:
        enabled: true                   # /health/liveness y /health/readiness
  info:
    git: { mode: simple }               # id del commit en /actuator/info
```

| Endpoint | Responde |
| --- | --- |
| `/health` | ¿Funciona? (agrega indicadores de db, disco, Redis, Kafka…) |
| `/health/liveness`, `/health/readiness` | ¿Me reinicias? / ¿Me envías tráfico? |
| `/metrics`, `/prometheus` | Números: peticiones, latencia, JVM, pool… |
| `/info` | Versión, commit de git, fecha del build |
| `/loggers` | Leer o **cambiar** niveles de log en ejecución |
| `/env`, `/configprops`, `/beans`, `/conditions` | Configuración y conexiones (¡sensible!) |
| `/threaddump`, `/heapdump` | Diagnóstico (¡muy sensible!) |

## Míralo en acción

```widget
{ "type": "http", "src": "actuator-http.json" }
```

## Liveness vs. readiness

```widget
{ "type": "flow", "src": "probes-flow.json" }
```

> **Liveness** = "¿estoy trabado? reiníciame". **Readiness** = "no me envíes tráfico ahora". Las dependencias externas van en **readiness**, nunca en liveness.

## Los tres pilares

![Tarjetas de logs, métricas y trazas, y una cascada de trazas donde el POST al servicio de pagos se lleva 295 de los 420 ms](pillars.es.svg)

| Pilar | Pregunta | En Spring Boot |
| --- | --- | --- |
| **Logs** | ¿Qué pasó? | SLF4J + Logback; logs JSON estructurados (`logging.structured.format.console=ecs`) |
| **Métricas** | ¿Cuánto, cada cuánto, qué tan rápido? | Micrometer → Prometheus → tableros y alertas en Grafana |
| **Trazas** | ¿Dónde se fue el tiempo entre servicios? | Micrometer Tracing + OpenTelemetry → Tempo, Jaeger, Zipkin |

El **traceId** es el pegamento: viaja entre servicios en el encabezado `traceparent` y se agrega a cada línea de log, así puedes saltar de una alerta a la traza y a los logs exactos.

## Tus propias métricas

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

// O de forma declarativa: un aspecto lo hace por ti (ver AOP)
@Observed(name = "orders.place")        // métrica + span
public Order place(PlaceOrder cmd) { … }
```

| Tipo | Mide | Ejemplo |
| --- | --- | --- |
| **Counter** | Algo que solo sube | Órdenes registradas, pagos fallidos |
| **Gauge** | Un valor actual | Tamaño de una cola, conexiones activas |
| **Timer** | Duraciones + conteo | Latencia del checkout (p95, p99) |
| **Distribution summary** | Tamaños | Monto de la orden, tamaño del payload |

> Mantén **baja la cardinalidad** de los tags: `status`, plantilla de `uri`, `method`. Nunca ids de usuario ni de orden.

## Health indicator propio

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

## Errores comunes

1. Exponer **todos** los endpoints (`include: "*"`) a internet: `env` y `heapdump` filtran secretos.
2. Dependencias externas en el probe de **liveness**: un parpadeo de la base de datos reinicia todos los pods.
3. Mirar la latencia **promedio** en lugar de **p95/p99**.
4. Tags de **alta cardinalidad** (id de usuario, URL completa con ids).
5. Logs sin **traceId**, o logs en texto plano que nadie puede consultar.
6. Alertas para todo: alerta sobre **síntomas que sienten los usuarios** (errores, latencia), no sobre cada pico de CPU.

## Puntos clave

- **Actuator** = endpoints de producción; expón solo lo necesario, en un **puerto de gestión protegido**.
- **Liveness** reinicia, **readiness** dirige el tráfico; las dependencias van en readiness.
- **Micrometer**: counters, gauges, timers; exporta a Prometheus; mira los **percentiles**.
- **Logs + métricas + trazas**, unidos por el **traceId**.
- Agrega **métricas de negocio** (órdenes registradas, pagos fallidos), no solo técnicas.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
