# Facade

> **En una frase:** dale a un subsistema complejo **un punto de entrada simple**, para que los clientes no necesiten saber (ni repetir) cómo trabajan juntas sus partes.

**Categoría:** estructural

## El problema

Hacer un pedido en tu tienda involucra varios servicios, en un orden específico:

1. `InventoryService.reserve(items)`
2. `PaymentService.charge(customer, total)` — y si falla, `inventory.release(items)`
3. `OrderRepository.save(…)`
4. `ShippingService.schedule(order)`
5. `NotificationService.sendConfirmation(order)`

El controlador REST lo hace. Luego el proceso batch nocturno de suscripciones también. Luego la herramienta de administración. **Tres copias** de la misma orquestación, y cuando alguien olvida el paso de compensación en una de ellas, vendes stock que no tienes.

## La solución

Crea una clase cuyo trabajo es **conocer el subsistema**: qué clases llamar, en qué orden y cómo deshacer un paso cuando algo falla. Expone una **API pequeña y de alto nivel** (`placeOrder(cart, customer)`), y todos los clientes la usan.

Las clases del subsistema no cambian, y no saben que la fachada existe.

![Izquierda: tres clientes conectados a cuatro servicios con doce líneas enredadas. Derecha: los mismos clientes llaman a una fachada que habla con los servicios](facade.es.svg)

## La estructura

Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "facade-uml.json" }
```

## Míralo en acción

```widget
{ "type": "flow", "src": "facade-flow.json" }
```

## Ejemplo: una fachada de checkout

```java
@Service
public class CheckoutFacade {

    private final InventoryService inventory;
    private final PaymentService payments;
    private final OrderRepository orders;
    private final ShippingService shipping;
    private final NotificationService notifications;

    // se omite la inyección por constructor

    @Transactional
    public Confirmation placeOrder(Cart cart, Customer customer) {
        inventory.reserve(cart.items());

        Payment payment;
        try {
            payment = payments.charge(customer, cart.total());
        } catch (PaymentException e) {
            inventory.release(cart.items());      // compensación, en UN solo lugar
            throw e;
        }

        Order order = orders.save(Order.from(cart, customer, payment));
        shipping.schedule(order);
        notifications.sendConfirmation(order);
        return Confirmation.of(order);
    }
}
```

Cada cliente se vuelve trivial:

```java
@PostMapping("/orders")
Confirmation placeOrder(@RequestBody OrderRequest request) {
    return checkout.placeOrder(request.cart(), currentCustomer());
}

@Scheduled(cron = "0 0 3 * * *")
void renewSubscriptions() {
    subscriptions.dueToday().forEach(s -> checkout.placeOrder(s.cart(), s.customer()));
}
```

## Fachadas que ya usas

| Fachada | Qué oculta |
| --- | --- |
| **SLF4J** (*Simple Logging **Facade** for Java*) | Logback, Log4j2, java.util.logging |
| **`JdbcTemplate`** | Conexiones, statements, result sets, traducción de excepciones, cierre de recursos |
| **`RestClient` / `RestTemplate`** | Conexiones HTTP, serialización, manejo de errores |
| **`JavaMailSender`** | Sesiones, transportes, mensajes MIME |
| **Servicios de aplicación** (`@Service`) | La orquestación de servicios de dominio y repositorios para un caso de uso |
| **API Gateway / Backend for Frontend** | Varios microservicios detrás de un endpoint (fachada a nivel de arquitectura) |

## Facade vs. Adapter vs. Mediator

| | Facade | Adapter | Mediator |
| --- | --- | --- | --- |
| Objetivo | **Simplificar** un subsistema | **Hacer que una interfaz encaje** en otra | **Coordinar** objetos que se hablan entre sí |
| Envuelve | Muchas clases | Normalmente una clase | — (los colegas hablan *a través* de él) |
| ¿El subsistema la conoce? | ❌ | ❌ | ✅ (los colegas llaman al mediador) |
| ¿Interfaz nueva? | ✅ más simple | ❌ una existente y esperada | ✅ |

## Ventajas

- **Simplicidad:** los clientes llaman a un método en lugar de aprender cinco servicios.
- **Sin orquestación duplicada:** el orden de los pasos y la compensación viven en un solo lugar.
- **Bajo acoplamiento:** los clientes dependen de una clase; el subsistema puede cambiar detrás.
- **Código legible:** el método de la fachada se lee como el proceso de negocio.
- **Capas:** un límite natural entre la capa web y el dominio.

## Desventajas

- **Riesgo de objeto dios:** una fachada que no para de crecer (pedidos, reembolsos, reportes, admin…) se vuelve la clase más grande del sistema.
- **Lógica de negocio infiltrada:** reglas que pertenecen al dominio terminan en la fachada.
- **Indirección extra** cuando el subsistema ya es simple.

## Cuándo usarla

- ✅ Un **caso de uso** necesita varios colaboradores en un orden fijo.
- ✅ Varios clientes (REST, mensajería, jobs) repiten la misma orquestación.
- ✅ Quieres **ocultar una librería o un subsistema legado** detrás de una API más pequeña.
- ✅ Los clientes móviles/web necesitan una llamada en lugar de muchas (**BFF**).
- ❌ El subsistema son una o dos clases simples: llámalas directamente.

## Errores comunes

1. Una fachada gigante para toda la aplicación. Divídela **por caso de uso o área**.
2. Mover reglas de dominio ("los clientes VIP tienen envío gratis") a la fachada.
3. Prohibir el acceso directo al subsistema cuando los clientes avanzados de verdad lo necesitan.
4. Hacer de la fachada un simple pasamanos que no simplifica nada.

## Patrones relacionados

- **Adapter:** también envuelve, pero para cambiar una interfaz, no para simplificar muchas.
- **Abstract Factory:** puede crear los objetos del subsistema que usa la fachada.
- **Singleton:** normalmente basta una instancia de la fachada (un bean de Spring).
- **Mediator:** centraliza la comunicación *entre* las partes, no *delante* de ellas.

## Puntos clave

- Facade = **una puerta simple** a un subsistema complejo.
- **Orquesta**; el subsistema sigue haciendo el trabajo.
- Elimina la orquestación duplicada y **centraliza la compensación**.
- SLF4J, `JdbcTemplate` y los API gateways son fachadas.
- Mantenla **enfocada**: por caso de uso, sin reglas de negocio.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
