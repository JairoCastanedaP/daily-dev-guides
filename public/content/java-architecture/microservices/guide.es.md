# Microservicios

> **En una frase:** construye el sistema como un conjunto de **servicios pequeños**, cada uno dueño de **una capacidad de negocio y de sus propios datos**, que se **despliegan de forma independiente** y se comunican entre sí por la red.

El término se hizo popular alrededor de 2014 gracias a **James Lewis y Martin Fowler**. Netflix, Amazon y Uber lo hicieron famoso, y el ecosistema Spring (Spring Boot + Spring Cloud) lo volvió común en el mundo Java.

> **Importante:** las arquitecturas por capas, hexagonal y clean describen cómo organizar el código **dentro** de una aplicación. Los microservicios describen cómo **dividir el sistema completo** en varias aplicaciones. Puedes (y deberías) usar hexagonal o clean **dentro** de cada microservicio.

## Monolito vs. microservicios

![Un monolito con una sola base de datos junto a microservicios independientes, cada uno con su propia base de datos](monolith-vs-micro.es.svg)

| | Monolito | Microservicios |
| --- | --- | --- |
| Despliegue | Una unidad: todo se despliega junto | Cada servicio se despliega por su cuenta |
| Base de datos | Normalmente una sola compartida | Una base de datos **por servicio** |
| Escalado | Se escala toda la app | Se escala solo el servicio que lo necesita |
| Comunicación | Llamadas a métodos en el mismo proceso | Llamadas por red (HTTP, mensajería) |
| Fallos | Un error puede tumbar todo | Los fallos se pueden aislar (si lo diseñas para eso) |
| Complejidad | En el código | En la infraestructura y la red |

## Características clave

- **Organizados por capacidades de negocio:** `order-service`, `payment-service`, `inventory-service`, no `database-service` ni `frontend-service`. En términos de DDD, cada servicio suele corresponder a un **bounded context**.
- **Base de datos por servicio:** un servicio nunca lee las tablas de otro. Pregunta a través de una API o escucha eventos.
- **Despliegue independiente:** puedes publicar `payment-service` el martes sin tocar los demás.
- **Endpoints inteligentes, tuberías tontas:** la lógica vive en los servicios; la red (HTTP, Kafka) solo transporta mensajes.
- **Diseñar para el fallo:** cualquier llamada remota puede ser lenta o fallar, así que los servicios usan timeouts, reintentos y circuit breakers.
- **Propiedad descentralizada:** cada equipo es dueño de sus servicios de punta a punta ("you build it, you run it").

## Cómo se comunican los servicios

| | Síncrona | Asíncrona |
| --- | --- | --- |
| Cómo | REST, gRPC | Eventos o mensajes a través de un broker |
| Herramientas Java | `RestClient`, OpenFeign, gRPC-Java | Spring Kafka, Spring AMQP (RabbitMQ) |
| El que llama… | espera la respuesta | publica y continúa |
| Acoplamiento | Temporal: ambos deben estar arriba | Bajo: el consumidor puede estar caído y ponerse al día después |
| Consistencia | Inmediata | **Eventual** |
| Sirve para | Consultas que necesitan respuesta ya | Avisar que algo ocurrió |

## Míralo en acción: crear un pedido

Cada banda es una parte de la plataforma. Observa una llamada **síncrona** (para validar al cliente) y luego eventos **asíncronos** que otros servicios consumen después.

```widget
{ "type": "flow", "src": "request-flow.json" }
```

## Ejemplo: una plataforma de pedidos con Spring

### Estructura del repositorio

```plaintext
shop-platform
├── api-gateway             ← Spring Cloud Gateway
├── order-service           ← PostgreSQL propio, hexagonal por dentro
├── customer-service        ← PostgreSQL propio
├── inventory-service       ← PostgreSQL propio
├── notification-service    ← sin base de datos
└── docker-compose.yml      ← Kafka, bases de datos, Zipkin
```

### API Gateway: un solo punto de entrada

```yaml
# api-gateway/src/main/resources/application.yml
# (el prefijo exacto de la propiedad depende de tu versión de Spring Cloud)
spring:
  cloud:
    gateway:
      routes:
        - id: orders
          uri: lb://order-service        # "lb" = resuelto por service discovery
          predicates:
            - Path=/api/orders/**
        - id: customers
          uri: lb://customer-service
          predicates:
            - Path=/api/customers/**
```

### Llamada síncrona con circuit breaker

`order-service` le pregunta a `customer-service` si el cliente puede comprar. Si `customer-service` está caído, **Resilience4j** abre el circuito y devuelve un fallback en lugar de esperar para siempre.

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
        return CustomerStatus.UNKNOWN;   // degradar con elegancia
    }
}
```

### Publicar un evento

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

> **Cuidado (doble escritura):** guardar en la base de datos y enviar a Kafka son dos sistemas distintos. Si la app se cae entre ambos, quedan desincronizados. El patrón **Transactional Outbox** lo resuelve: guarda el evento en una tabla `outbox` en la misma transacción y publícalo desde ahí.

### Consumir el evento en otro servicio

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

`inventory-service` no llama a `order-service`, y `order-service` no sabe quién escucha. Eso es **bajo acoplamiento**.

## Transacciones entre servicios: el patrón Saga

Con una base de datos por servicio no existe una única transacción. Una **saga** es una secuencia de **transacciones locales**; si un paso falla, los anteriores se deshacen con **acciones de compensación**.

```widget
{ "type": "flow", "src": "saga-flow.json" }
```

Hay dos estilos:

- **Coreografía** (la animación de arriba): cada servicio reacciona a eventos y publica otros nuevos. Es simple, pero el flujo queda repartido entre servicios.
- **Orquestación:** un orquestador central le dice a cada servicio qué hacer después. Es más fácil de seguir, pero es un componente más.

## Patrones y herramientas esenciales

| Problema | Patrón | Herramienta Java / Spring |
| --- | --- | --- |
| Un punto de entrada, autenticación, enrutamiento | API Gateway | Spring Cloud Gateway |
| ¿Dónde está cada servicio? | Service discovery | Eureka, DNS de Kubernetes |
| Una dependencia está fallando | Circuit breaker, retry, timeout | Resilience4j |
| Transacción entre servicios | Saga | Eventos en Kafka, Axon, Temporal |
| Consistencia entre BD y mensajes | Transactional Outbox | Debezium, eventos de Spring Modulith |
| Seguir una petición entre servicios | Trazabilidad distribuida | Micrometer Tracing + Zipkin / Jaeger |
| Configuración por ambiente | Configuración centralizada | Spring Cloud Config, ConfigMaps de Kubernetes |
| Migrar desde un monolito paso a paso | Strangler fig | Rutas del gateway |

## Ventajas

- **Despliegue independiente** y publicaciones más rápidas por equipo.
- **Escalado independiente:** más instancias solo para el servicio ocupado.
- **Aislamiento de fallos:** un fallo en notificaciones no detiene los pedidos (si está bien diseñado).
- **Libertad tecnológica:** cada servicio puede elegir su stack.
- **Autonomía de los equipos:** equipos pequeños dueños de servicios pequeños.

## Desventajas

- **Complejidad de un sistema distribuido:** latencia de red, fallos parciales, reintentos, mensajes duplicados.
- **La consistencia de datos es más difícil:** consistencia eventual, sagas, outbox.
- **Costo operativo:** muchos despliegues, bases de datos, pipelines, dashboards y alertas.
- **Pruebas y depuración más difíciles:** necesitas pruebas de contrato y trazabilidad distribuida.
- **Las fronteras equivocadas salen caras:** mover lógica entre servicios es mucho más difícil que entre paquetes.

## Cuándo usarlos

- **Varios equipos** trabajando en el mismo producto que se bloquean entre sí en un monolito.
- Partes del sistema con **cargas o necesidades de disponibilidad muy distintas**.
- Una organización con **DevOps maduro**: CI/CD, contenedores, monitoreo.

Para un producto nuevo o un equipo pequeño, empieza con un **monolito modular**: una sola aplicación desplegable con módulos internos claros (cada uno hexagonal o clean). Separa un módulo en un servicio solo cuando haya una razón real.

## Errores comunes

1. **Base de datos compartida:** dos servicios leyendo y escribiendo las mismas tablas.
2. **Monolito distribuido:** servicios que siempre deben desplegarse juntos por código compartido, BD compartida o largas cadenas de llamadas síncronas.
3. **Demasiado finos ("nanoservicios"):** un servicio por entidad o por operación CRUD.
4. **Ignorar los fallos:** sin timeouts, sin circuit breakers, sin consumidores idempotentes.
5. **Sin observabilidad:** sin trazas ni logs centralizados, encontrar un error se vuelve una cacería entre diez servicios.

## Puntos clave

- Los microservicios dividen el **sistema**; por capas, hexagonal o clean organizan el código **dentro** de cada servicio.
- Cada servicio es dueño de **una capacidad de negocio y de sus propios datos**, y se despliega de forma independiente.
- Usa llamadas **síncronas** cuando necesitas una respuesta ya y **eventos** para avisar que algo ocurrió.
- Sin una transacción compartida, usa **sagas** con compensaciones y el patrón **outbox**.
- Los microservicios cambian complejidad de código por **complejidad operativa**; ante la duda, empieza con un monolito modular.

## Vocabulario

Las palabras están en inglés para que sigas practicando: intenta recordar su significado antes de voltear la tarjeta.

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
