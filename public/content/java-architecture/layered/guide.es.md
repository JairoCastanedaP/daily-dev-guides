# Arquitectura por capas

> **En una frase:** divide la aplicación en capas horizontales, donde cada capa tiene una sola responsabilidad y solo se comunica con la capa que está justo debajo.

La arquitectura por capas (también llamada **arquitectura N-tier**) es la forma más común de organizar un backend en Java. Si has construido una app con Spring Boot usando clases `@RestController`, `@Service` y `@Repository`, ya la has usado.

## Las capas

Una aplicación Java típica tiene tres o cuatro capas:

| Capa | Responsabilidad | Clases típicas en Spring |
| --- | --- | --- |
| **Presentación** (Web / API) | Recibe peticiones HTTP, valida la entrada y devuelve respuestas | `@RestController`, DTOs de request/response |
| **Negocio** (Service) | Reglas de negocio, casos de uso, transacciones | `@Service` |
| **Persistencia** (Acceso a datos) | Lee y escribe datos | `@Repository`, interfaces de Spring Data JPA |
| **Base de datos** | Almacena los datos | MySQL, PostgreSQL, Oracle… |

![Arquitectura por capas: presentación, negocio y persistencia sobre la base de datos](layers.es.svg)

> **Imagínala como un pastel:** cada capa se apoya en la de abajo. No puedes comerte la porción de arriba y saltar directo a la de abajo.

## La regla de dependencias

La regla clave es simple: **las dependencias apuntan hacia abajo**.

- El controller conoce al service, pero el service **no conoce** al controller.
- El service conoce al repository, pero el repository **no conoce** al service.
- Una capa inferior nunca llama a una capa superior.

Hay dos variantes:

- **Capas cerradas (estrictas):** una capa solo puede llamar a la capa **inmediatamente** inferior. El controller debe pasar por el service; no puede llamar directamente al repository.
- **Capas abiertas (relajadas):** una capa puede saltarse capas. Es más rápido de escribir, pero con el tiempo suele generar desorden.

> **Regla práctica:** mantén tus capas cerradas. Un controller que llama directamente a un repository es un *code smell* común.

## Míralo en acción

Presiona **Reproducir** (o usa **Siguiente**) y observa cómo una petición baja por las capas y la respuesta vuelve a subir.

```widget
{ "type": "flow", "src": "request-flow.json" }
```

## Ejemplo: una pequeña API de pedidos

### Estructura de paquetes

El enfoque más común es **paquetes por capa** (*package by layer*):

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

### Capa de presentación

El controller solo se ocupa de lo relacionado con HTTP: entrada, salida y códigos de estado. **Delega** todo el trabajo de negocio al service.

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

### Capa de negocio

El service contiene las **reglas de negocio** y define el **límite de la transacción**.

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
        // Regla de negocio: un pedido no puede superar el monto máximo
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

### Capa de persistencia

Con Spring Data JPA, el repository suele ser solo una interfaz.

```java
public interface OrderRepository extends JpaRepository<Order, Long> {

    List<Order> findByCustomerId(Long customerId);
}
```

### DTOs vs. entidades

Fíjate en que el controller recibe un `CreateOrderRequest` y devuelve un `OrderResponse`, **no** la entidad JPA `Order`. Así el modelo de base de datos no se filtra al contrato de la API.

```java
public record CreateOrderRequest(@NotNull Long customerId, @NotNull @Positive BigDecimal amount) {}

public record OrderResponse(Long id, Long customerId, BigDecimal amount) {
    public static OrderResponse from(Order order) {
        return new OrderResponse(order.getId(), order.getCustomerId(), order.getAmount());
    }
}
```

## Ventajas

- **Fácil de entender:** casi todos los desarrolladores Java la conocen.
- **Separación de responsabilidades:** el código HTTP, las reglas de negocio y el acceso a datos viven en lugares distintos.
- **Rápida para empezar:** Spring Boot y la mayoría de tutoriales siguen esta estructura.
- **Fácil de probar por capa:** puedes simular (*mock*) el repository al probar el service.

## Desventajas

- **La capa de negocio depende de la capa de persistencia.** Tus reglas quedan acopladas a JPA, así que cambiar la tecnología de base de datos afecta el núcleo de la app.
- **Modelo de dominio anémico:** las entidades se vuelven simples contenedores de datos con getters y setters, mientras toda la lógica se acumula en services enormes.
- **Los paquetes por capa esconden el negocio:** al ver las carpetas ves `controller` y `service`, no *qué* hace la aplicación.
- **Capas de paso:** a veces un método del service solo llama al repository sin aportar nada (antipatrón *sinkhole*).

> Estas desventajas son justo lo que intentan resolver la **arquitectura hexagonal** y la **clean architecture**. Tenlas en mente para los próximos temas.

## Cuándo usarla

- Aplicaciones con mucho CRUD y reglas de negocio simples.
- Proyectos pequeños y medianos, prototipos y herramientas internas.
- Equipos que necesitan una estructura que todos ya conocen.

Considera otro estilo cuando las reglas de negocio sean complejas, cuando necesites cambiar fácilmente la infraestructura (base de datos, mensajería, APIs externas) o cuando el dominio deba poder probarse sin ningún framework.

## Errores comunes

1. Llamar a un repository desde un controller (saltándose la capa de negocio).
2. Poner reglas de negocio dentro de los controllers.
3. Devolver entidades JPA directamente desde los endpoints REST.
4. Poner `@Transactional` en los controllers en lugar de los services.
5. Services con miles de líneas (*god services*).

## Puntos clave

- Las capas son **cortes horizontales**, cada uno con una sola responsabilidad.
- Las dependencias van **solo de arriba hacia abajo**.
- La **capa de service** es dueña de las reglas de negocio y las transacciones.
- Usa **DTOs** en el borde de la capa de presentación.
- Es simple y popular, pero acopla la lógica de negocio a la infraestructura.

## Vocabulario

Las palabras están en inglés para que sigas practicando: intenta recordar su significado antes de voltear la tarjeta.

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
