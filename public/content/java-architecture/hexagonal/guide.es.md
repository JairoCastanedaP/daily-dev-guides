# Arquitectura hexagonal

> **En una frase:** pon la lógica de negocio en el centro, define **puertos** (interfaces) para todo lo que necesita del exterior y conecta el mundo exterior mediante **adaptadores** que se enchufan en esos puertos.

La arquitectura hexagonal fue propuesta por **Alistair Cockburn** en 2005. Su otro nombre lo resume todo: **Puertos y Adaptadores** (*Ports and Adapters*). La forma de hexágono no es importante. Es solo una manera de dibujar un núcleo con varios "lados" donde se pueden conectar cosas.

## El problema que resuelve

En la [arquitectura por capas](/java-architecture/layered), la capa de negocio depende de la capa de persistencia:

```plaintext
Controller ──► Service ──► Repository (JPA) ──► Base de datos
                  │
                  └── las reglas de negocio dependen de JPA 😟
```

Si cambias la base de datos, agregas una cola de mensajes o quieres probar una regla sin Spring, el núcleo de tu app se ve afectado. La arquitectura hexagonal **invierte** esa dependencia: el núcleo no conoce JPA, HTTP ni Kafka. Las tecnologías dependen del núcleo.

## Las piezas

![Arquitectura hexagonal: el dominio en el centro, los puertos en el borde y los adaptadores afuera](hexagon.es.svg)

| Concepto | Qué es | Ejemplo en Java |
| --- | --- | --- |
| **Dominio** | Entidades y reglas de negocio. Java puro, sin frameworks. | `Order`, `Money`, `OrderStatus` |
| **Puerto de entrada** (driving port) | Interfaz que describe lo que la aplicación **ofrece**: un caso de uso. | `CreateOrderUseCase` |
| **Servicio de aplicación** | Implementa un puerto de entrada. Orquesta el dominio y llama a los puertos de salida. | `CreateOrderService` |
| **Puerto de salida** (driven port) | Interfaz que describe lo que la aplicación **necesita** del exterior. | `SaveOrderPort`, `LoadCustomerPort` |
| **Adaptador primario** (driving) | Algo que **llama** a la aplicación. | REST controller, CLI, scheduler, test |
| **Adaptador secundario** (driven) | Algo a lo que la aplicación **llama** a través de un puerto de salida. | Adaptador JPA, productor Kafka, cliente HTTP |

> **Truco para recordarlo:** los adaptadores *driving* están a la **izquierda** y **conducen** (inician) la acción. Los adaptadores *driven* están a la **derecha** y son **conducidos** (usados) por la aplicación.

## La regla de dependencias

**Todas las dependencias apuntan hacia adentro, hacia el núcleo.**

- El REST controller depende del puerto de entrada (`CreateOrderUseCase`).
- El adaptador JPA depende del puerto de salida (`SaveOrderPort`), porque lo **implementa**.
- El dominio y los casos de uso no dependen de **nada** externo: ni Spring, ni JPA, ni Jackson.

Esto es el **Principio de Inversión de Dependencias** (la "D" de SOLID): el núcleo es dueño de la interfaz y la infraestructura aporta la implementación.

## Míralo en acción

Sigue una petición `POST /api/orders`. Fíjate en cómo baja por el lado **driving**, atraviesa el núcleo y sube por el lado **driven**.

```widget
{ "type": "flow", "src": "request-flow.json" }
```

## Ejemplo: la API de pedidos, estilo hexagonal

### Estructura de paquetes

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

### Dominio: Java puro con comportamiento real

El modelo de dominio **no tiene anotaciones** y contiene las reglas. Compáralo con la entidad anémica del ejemplo por capas.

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

    /** Método fábrica: la regla vive dentro del dominio. */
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

### Puertos: interfaces que pertenecen al núcleo

```java
// Puerto de entrada: lo que la aplicación ofrece
public interface CreateOrderUseCase {
    Order createOrder(CreateOrderCommand command);
}

public record CreateOrderCommand(Long customerId, BigDecimal amount) {}

// Puerto de salida: lo que la aplicación necesita
public interface SaveOrderPort {
    Order save(Order order);
}
```

### Servicio de aplicación: implementa el caso de uso

Solo conoce el dominio y los puertos. **No** sabe que existe una base de datos.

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

### Adaptador primario: el REST controller

```java
@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final CreateOrderUseCase createOrderUseCase;   // depende del PUERTO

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

### Adaptador secundario: persistencia con JPA

La entidad JPA vive **aquí**, en el adaptador, no en el dominio. El adaptador traduce entre ambos modelos.

```java
@Component
public class OrderPersistenceAdapter implements SaveOrderPort {   // implementa el PUERTO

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

### Conectando todo

Como el núcleo no tiene anotaciones de Spring, una clase de configuración crea los beans de los casos de uso:

```java
@Configuration
public class BeanConfiguration {

    @Bean
    CreateOrderUseCase createOrderUseCase(SaveOrderPort saveOrderPort) {
        return new CreateOrderService(saveOrderPort);
    }
}
```

> Muchos equipos aceptan `@Service` en los servicios de aplicación para ahorrarse este paso. Es una concesión pragmática; lo importante es que el **dominio** quede libre de frameworks.

## Pruebas: la gran ganancia

Como el núcleo solo depende de interfaces, puedes reemplazar la base de datos por un simple **adaptador en memoria** y probar la lógica de negocio en milisegundos, sin Spring ni base de datos.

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

## Por capas vs. hexagonal

| | Por capas | Hexagonal |
| --- | --- | --- |
| Forma | Pila horizontal | Núcleo + puertos + adaptadores |
| La lógica de negocio depende de | La capa de persistencia | Nada (solo de sus propias interfaces) |
| Entidad de base de datos | Es el modelo de dominio | Vive en un adaptador, separada del dominio |
| Cambiar la BD / agregar Kafka | Toca los services | Agregar o reemplazar un adaptador |
| Pruebas unitarias del núcleo | Requiere mocks de repositories | Java puro, adaptadores falsos |
| Cantidad de código | Menos | Más (puertos, mappers, dos modelos) |

## Ventajas

- **La lógica de negocio queda aislada** y es fácil de leer, porque no la rodea ruido técnico.
- **La tecnología puede cambiar** (base de datos, mensajería, APIs externas) escribiendo un nuevo adaptador.
- **Pruebas rápidas y simples** del núcleo con adaptadores falsos.
- **Varios puntos de entrada** (REST, CLI, eventos, tests) reutilizan los mismos casos de uso.

## Desventajas

- **Más archivos y código repetitivo:** puertos, adaptadores, mappers y dos modelos (dominio y JPA).
- **Costo de mapeo:** convertir entre objetos de dominio, entidades JPA y DTOs.
- **Exagerada para un CRUD simple:** si casi no hay reglas, las capas extra aportan poco.
- **Fácil hacerla "a medias"** (ver errores comunes) y pagar el costo sin obtener el beneficio.

## Cuándo usarla

- Aplicaciones con **reglas de negocio importantes** que vivirán por años.
- Sistemas con **muchas integraciones** (bases de datos, colas, APIs de terceros) que pueden cambiar.
- Equipos que quieren **pruebas unitarias rápidas** del dominio.

Para una app CRUD pequeña o un prototipo, una arquitectura por capas bien organizada suele ser suficiente.

## Errores comunes

1. Poner `@Entity`, `@Table` o anotaciones de Jackson en el modelo de **dominio**.
2. Dejar que el controller llame directamente al adaptador JPA, saltándose el puerto de entrada.
3. Definir los puertos de salida en el paquete del **adaptador** en lugar del núcleo (el núcleo debe ser dueño de sus interfaces).
4. Devolver entidades JPA o DTOs desde los casos de uso en lugar de objetos de dominio.
5. Crear puertos que solo copian `JpaRepository` (`findAll`, `save`, `delete`…) en lugar de describir lo que necesita el caso de uso.

## Puntos clave

- El **dominio** está en el centro y no depende de nada externo.
- Los **puertos** son interfaces que pertenecen al núcleo: *entrada* = lo que ofrece, *salida* = lo que necesita.
- Los **adaptadores** conectan tecnologías con puertos: los *driving* llaman a la app, los *driven* son llamados por ella.
- Todas las dependencias apuntan **hacia adentro** gracias a la inversión de dependencias.
- La recompensa es aislamiento y facilidad de prueba; el precio es más código.

## Vocabulario

Las palabras están en inglés para que sigas practicando: intenta recordar su significado antes de voltear la tarjeta.

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
