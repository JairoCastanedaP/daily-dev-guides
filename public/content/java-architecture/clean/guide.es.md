# Clean Architecture

> **En una frase:** organiza el código en **círculos concéntricos**, con las reglas de negocio en el centro y los frameworks afuera, y haz que las dependencias del código apunten **solo hacia adentro**.

Clean Architecture fue descrita por **Robert C. Martin ("Uncle Bob")** en 2012 y luego en su libro *Clean Architecture* (2017). No es una idea completamente nueva: **unifica** la arquitectura hexagonal, la arquitectura cebolla (*onion*) y estilos similares bajo una sola regla.

## Los círculos

![Clean Architecture: cuatro círculos concéntricos con las entidades en el centro](circles.es.svg)

| Círculo (de adentro hacia afuera) | Contiene | Ejemplo en Java |
| --- | --- | --- |
| **Entidades** | Reglas de negocio empresariales: las más generales y estables. | `Order`, `Money` |
| **Casos de uso** | Reglas de negocio de la aplicación: lo que hace la app, paso a paso. | `CreateOrderInteractor`, `OrderGateway` (interfaz) |
| **Adaptadores de interfaz** | Convierten datos entre los casos de uso y el mundo exterior. | `OrderController`, `OrderPresenter`, `JpaOrderGateway` |
| **Frameworks y drivers** | Herramientas y detalles: framework web, base de datos, UI, dispositivos. | Spring Boot, Hibernate, MySQL, React |

> **Truco para recordarlo:** mientras más cerca del centro, **más importante y menos probable que cambie**. Los frameworks cambian cada pocos años; la regla "un pedido no puede superar 10.000" puede vivir por décadas.

## La regla de dependencias

Esta es la regla más importante:

> **Las dependencias del código fuente solo pueden apuntar hacia adentro.** Nada de un círculo interno puede saber algo de un círculo externo: ni el nombre de una clase, ni una función, ni un formato de datos.

- Las entidades no saben nada de los casos de uso.
- Los casos de uso no saben nada de controllers, Spring, JPA ni HTTP.
- Cuando un círculo interno necesita algo de uno externo (por ejemplo, guardar datos), define una **interfaz** y el círculo externo la implementa. Es otra vez la inversión de dependencias.

## Fronteras y los datos que las cruzan

Un caso de uso tiene dos "puertas":

- **Frontera de entrada (input boundary):** una interfaz que llama el controller (`CreateOrderInputBoundary`).
- **Frontera de salida (output boundary):** una interfaz que el caso de uso llama para entregar el resultado (`CreateOrderOutputBoundary`), implementada por un **presenter**.

Los datos que cruzan una frontera deben ser **estructuras de datos simples** (request y response models), definidas en el círculo interno. Nunca pases hacia adentro una entidad JPA, un `HttpServletRequest` o un `ResponseEntity`.

## Míralo en acción

Cada banda de color es un círculo. Observa cómo la petición cruza las fronteras y fíjate en el **presenter**, la pieza nueva comparada con la arquitectura hexagonal.

```widget
{ "type": "flow", "src": "request-flow.json" }
```

## Ejemplo: la API de pedidos, estilo clean

### Estructura de paquetes ("screaming architecture")

Uncle Bob dice que la estructura principal debe **gritar los casos de uso**, no el framework. Al mirar las carpetas deberías ver *create order*, no *controllers y services*.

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

### Entidad: reglas de negocio empresariales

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

### Caso de uso: fronteras, modelos y el interactor

```java
// Frontera de entrada: lo que llama el controller
public interface CreateOrderInputBoundary {
    void execute(CreateOrderRequestModel request);
}

// Frontera de salida: cómo el caso de uso entrega su resultado
public interface CreateOrderOutputBoundary {
    void present(CreateOrderResponseModel response);
}

// Gateway: lo que el caso de uso necesita para guardar datos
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
        Order order = Order.create(request.customerId(), request.amount());  // reglas de la entidad
        Order saved = gateway.save(order);                                   // a través de una interfaz
        presenter.present(new CreateOrderResponseModel(saved.getId(), saved.getAmount()));
    }
}
```

Fíjate: **sin Spring, sin JPA, sin HTTP**. Solo Java y la entidad.

### Adaptadores de interfaz: controller, presenter y gateway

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
        // Las decisiones de formato viven aquí, no en el caso de uso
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

> **Nota pragmática:** muchos equipos omiten la frontera de salida y simplemente **devuelven** el response model desde el interactor. Es una simplificación común y aceptada; la regla de dependencias se sigue respetando.

### Hacer cumplir la regla con una prueba

Las reglas de un diagrama son fáciles de romper. Con **ArchUnit**, el build falla si un círculo interno importa uno externo:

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

Otra opción es separar los círculos en **módulos de Maven o Gradle**: si el módulo `usecase` no declara una dependencia de Spring, simplemente no puede importarlo.

## La familia: por capas, hexagonal y clean

![Arquitectura por capas, hexagonal y clean, lado a lado](family.es.svg)

| | Por capas | Hexagonal | Clean |
| --- | --- | --- | --- |
| Autor / año | N-tier clásico | Alistair Cockburn, 2005 | Robert C. Martin, 2012 |
| Forma | Pila | Hexágono con puertos | Círculos concéntricos |
| ¿El núcleo depende de la BD? | Sí | No | No |
| Capas dentro del núcleo | — | No las define | Entidades + Casos de uso |
| Formato de la salida | Controller / service | Adaptador primario | Presenter |
| Idea clave | Separar por rol técnico | Puertos y adaptadores | La regla de dependencias |

La hexagonal y la clean son **primas**: ambas aíslan el núcleo de negocio e invierten las dependencias. Clean agrega más vocabulario y estructura dentro del núcleo.

## Ventajas

- **Independencia del framework:** Spring, JPA o la UI pueden cambiar sin tocar las reglas de negocio.
- **Facilidad de prueba:** entidades e interactores son Java puro.
- **Un lugar claro para cada cosa:** reglas, casos de uso, formato y detalles técnicos tienen su propio círculo.
- **Estructura que "grita":** los nuevos desarrolladores ven qué hace el sistema.

## Desventajas

- **La de más ceremonia de las tres:** fronteras, request/response models, presenters, gateways y mappers.
- **Muchas clases pequeñas** por caso de uso; puede sentirse pesada para funcionalidades simples.
- **Fácil sobrediseñar:** aplicar cada pieza "al pie de la letra" en un CRUD es perder tiempo.

## Cuándo usarla

- Sistemas grandes y de larga vida con **reglas de negocio ricas**.
- Productos que pueden necesitar **varios mecanismos de entrega** (REST, CLI, batch, mensajería).
- Equipos que quieren reglas de arquitectura explícitas y verificables.

Empieza de forma pragmática: cumple la regla de dependencias de forma estricta y agrega presenters o modelos separados solo donde valgan la pena.

## Errores comunes

1. Casos de uso que devuelven `ResponseEntity` o importan anotaciones de Spring.
2. Pasar entidades JPA a través de las fronteras "porque es más rápido".
3. Poner el formato (moneda, fechas, mensajes para la UI) dentro del interactor en lugar del presenter.
4. Organizar los paquetes por framework (`controllers`, `services`), así la arquitectura no grita los casos de uso.
5. Dibujar los círculos pero nunca **hacerlos cumplir** con módulos o pruebas de ArchUnit.

## Puntos clave

- Cuatro círculos: **Entidades → Casos de uso → Adaptadores de interfaz → Frameworks y drivers**.
- **La regla de dependencias:** las dependencias del código apuntan solo hacia adentro.
- Los círculos internos definen **interfaces** (fronteras, gateways); los externos las implementan.
- Los **presenters** transforman la salida del caso de uso en lo que necesita la vista.
- Es de la misma familia que la hexagonal, con más estructura dentro del núcleo.

## Vocabulario

Las palabras están en inglés para que sigas practicando: intenta recordar su significado antes de voltear la tarjeta.

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
