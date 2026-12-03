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

## De la teoría a la infraestructura

Los diagramas con cajas llamadas "servicio A" son fáciles de entender, pero ¿dónde **corren** realmente esos servicios? Este es un despliegue **on-premise** realista, muy común en bancos, aseguradoras y entidades de gobierno: microservicios empaquetados como WAR, corriendo en un **cluster de WebLogic** detrás de un **balanceador F5**, con una base de datos **Oracle**. Todas las IPs son valores de ejemplo.

![Infraestructura on-premise con balanceador, API gateway, cluster WebLogic, Oracle y Kafka](infrastructure.es.svg)

### Cómo leerlo

- **Zonas de red y firewalls:** la **DMZ** es la única zona accesible desde Internet. La **zona app** aloja los servidores de aplicación y la **zona de datos** aloja las bases de datos y los brokers. Los firewalls (FW) solo abren los puertos estrictamente necesarios.
- **Balanceador de carga (F5 BIG-IP):** expone una **VIP** (IP virtual), termina el TLS y reenvía el tráfico al gateway.
- **API Gateway:** enruta `/api/orders/**` y `/api/customers/**` a las instancias correctas.
- **Dominio WebLogic:** la unidad de administración.
  - **AdminServer** (`:7001`): consola y configuración. **No** atiende tráfico de negocio.
  - **Cluster** `ms_cluster`: un grupo de managed servers que comparten configuración y despliegues.
  - **Managed servers:** cada uno es una **JVM** con su propio puerto. `ms_orders_1` (`:8001`) corre `order-service.war` y `ms_customers_1` (`:8002`) corre `customer-service.war`.
  - **Node Manager** (`:5556`): un agente en cada máquina que inicia, detiene y **reinicia** los managed servers.
- **Dos nodos, dos instancias de cada servicio:** si `appnode01` falla, `appnode02` sigue atendiendo. Eso es **alta disponibilidad**.
- **Oracle Database 19c:** una base de datos contenedora (CDB) con una **base de datos enchufable (PDB) por servicio**. Así se mantiene "una base de datos por servicio" sin pagar un servidor distinto para cada uno.
- **Kafka:** tres brokers, así los eventos sobreviven a la caída de uno.

### Inventario de hosts

| Host | IP | Rol | Puertos |
| --- | --- | --- | --- |
| `lb-f5-01` | `10.10.0.10` (VIP) | Balanceador F5 BIG-IP | 443 |
| `gw01` | `10.20.1.10` | Spring Cloud Gateway | 8080 |
| `wls-admin` | `10.20.1.5` | AdminServer de WebLogic | 7001 |
| `appnode01` | `10.20.1.21` | `ms_orders_1`, `ms_customers_1`, Node Manager | 8001, 8002, 5556 |
| `appnode02` | `10.20.1.22` | `ms_orders_2`, `ms_customers_2`, Node Manager | 8001, 8002, 5556 |
| `dbora01` | `10.30.1.50` | Oracle Database 19c (19.22): `ORDERSPDB`, `CUSTPDB` | 1521 |
| `kafka01-03` | `10.30.1.61`–`63` | Brokers de Kafka | 9092 |

### Reglas de firewall

| Origen | Destino | Puerto | Para qué |
| --- | --- | --- | --- |
| Internet | `10.10.0.10` | 443 | Usuarios (HTTPS) |
| `10.10.0.0/24` (F5) | `10.20.1.10` | 8080 | Tráfico de la API hacia el gateway |
| `10.20.1.10` (gateway) | `10.20.1.21`–`22` | 8001, 8002 | Del gateway a los microservicios |
| `10.20.1.21`–`22` | `10.30.1.50` | 1521 | JDBC hacia Oracle |
| `10.20.1.21`–`22` | `10.30.1.61`–`63` | 9092 | Publicar y consumir eventos |
| Red de administración | `10.20.1.5` | 7001 | Consola de WebLogic |
| *Todo lo demás* | — | — | **Denegado** |

### Sigue una petición a través de la infraestructura

```widget
{ "type": "flow", "src": "infra-flow.json" }
```

### La configuración que conecta las piezas

**1. Gateway → instancias.** Sin Eureka, el gateway puede usar una lista estática de instancias (`SimpleDiscoveryClient` de Spring Cloud):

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

**2. Data source de WebLogic → Oracle.** El pool de conexiones se define en WebLogic (consola o WLST) y se asigna al cluster:

```plaintext
Name ............ OrdersDS
JNDI name ....... jdbc/OrdersDS
URL ............. jdbc:oracle:thin:@//10.30.1.50:1521/ORDERSPDB
Driver .......... oracle.jdbc.OracleDriver
User ............ ORDERS_APP
Capacity ........ initial 5 · max 30
Targets ......... ms_cluster
```

El servicio no conoce la IP ni la contraseña; solo busca el nombre JNDI:

```properties
# order-service: application.properties
spring.datasource.jndi-name=jdbc/OrdersDS
```

**3. Spring Boot como WAR en WebLogic:**

```java
@SpringBootApplication
public class OrderServiceApplication extends SpringBootServletInitializer {

    public static void main(String[] args) {
        SpringApplication.run(OrderServiceApplication.class, args);
    }
}
```

Pon `<packaging>war</packaging>` en el `pom.xml` y marca el Tomcat embebido como `provided`, porque ahora el servidor es WebLogic.

> **Ojo con las versiones:** Spring Boot 3 usa el namespace `jakarta.*` (Jakarta EE 9+), así que necesita **WebLogic 15.1.1 o superior**. En WebLogic 12c o 14c (`javax.*`) debes quedarte en Spring Boot 2.7.

### La misma imagen en Kubernetes

| On-premise (WebLogic) | Kubernetes |
| --- | --- |
| F5 + VIP | Balanceador de la nube + Ingress |
| AdminServer | Plano de control (API server) |
| Nodo `appnode01` | Worker node |
| Managed server `ms_orders_1` | Pod |
| Cluster con 2 managed servers | Deployment con `replicas: 2` |
| Node Manager reinicia un servidor | kubelet reinicia un contenedor (liveness probe) |
| Lista estática de instancias en el gateway | Service con DNS: `order-service.shop.svc` |
| Data source JDBC (JNDI) | Secret + ConfigMap + HikariCP |

Los conceptos son los mismos: **punto de entrada, enrutamiento, varias instancias por servicio, health checks, una base de datos por servicio**. Solo cambian las herramientas.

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
