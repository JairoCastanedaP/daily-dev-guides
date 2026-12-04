# Observer

> **En una frase:** cuando algo pasa en un objeto (el **sujeto**), todos los objetos que se **suscribieron** a él (los **observadores**) son notificados automáticamente, sin que el sujeto sepa quiénes son.

**Categoría:** comportamiento · **También conocido como:** Publicar/Suscribir, Listener, Evento

## El problema

Cuando se paga un pedido, deben pasar varias cosas:

```java
@Transactional
public void markPaid(long orderId) {
    Order order = orders.markPaid(orderId);
    emailService.sendConfirmation(order);      // marketing
    inventoryService.markSold(order);          // bodega
    invoiceService.issue(order);               // finanzas
    analyticsService.track(order);             // equipo de datos
    loyaltyService.addPoints(order);           // agregado la semana pasada…
}
```

`OrderService` ahora depende de **cinco** servicios de cinco equipos. Cada reacción nueva edita este método. Si analítica es lenta, el cliente espera. Si falla el servidor de correo, **el pago se revierte**.

## La solución

El sujeto solo **anuncia** lo que pasó. Quien esté interesado se **suscribe** y reacciona por su cuenta. El sujeto no sabe nada de ellos, excepto que implementan una interfaz de listener (o, en Spring, que escuchan un tipo de evento).

![Un evento OrderPaid se propaga como una onda; cada listener suscrito se ilumina cuando la onda lo alcanza](observer.es.svg)

## La estructura

Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "observer-uml.json" }
```

## Míralo en acción

```widget
{ "type": "flow", "src": "observer-flow.json" }
```

## Ejemplo 1: Observer clásico

```java
public interface OrderListener {
    void onPaid(Order order);
}

public class OrderService {
    private final List<OrderListener> listeners = new CopyOnWriteArrayList<>();

    public void subscribe(OrderListener l)   { listeners.add(l); }
    public void unsubscribe(OrderListener l) { listeners.remove(l); }

    public void markPaid(long orderId) {
        Order order = orders.markPaid(orderId);
        listeners.forEach(l -> l.onPaid(order));     // notificar a todos
    }
}

orderService.subscribe(order -> emails.sendConfirmation(order));
orderService.subscribe(order -> inventory.markSold(order));
```

## Ejemplo 2: a la manera de Spring (lo que realmente escribirás)

El contexto de aplicación de Spring **es** el sujeto: cualquier bean publica, cualquier bean escucha.

```java
public record OrderPaid(long orderId, Money total) { }          // el evento: un record simple

@Service
public class OrderService {
    private final ApplicationEventPublisher events;

    @Transactional
    public void markPaid(long orderId) {
        Order order = orders.markPaid(orderId);
        events.publishEvent(new OrderPaid(order.id(), order.total()));   // anunciar, y ya
    }
}

@Component
class ConfirmationEmailListener {
    @TransactionalEventListener          // solo DESPUÉS del commit de la transacción
    @Async                               // en otro hilo: no hace lento el pago
    void on(OrderPaid event) {
        emails.sendConfirmation(event.orderId());
    }
}

@Component
class LoyaltyListener {
    @EventListener                       // mismo hilo, dentro de la transacción
    void on(OrderPaid event) {
        loyalty.addPoints(event.orderId(), event.total());
    }
}
```

| Anotación | Cuándo se ejecuta | Si falla |
| --- | --- | --- |
| `@EventListener` | De inmediato, **mismo hilo**, dentro de la transacción del publicador | La excepción llega al publicador → **rollback** |
| `@TransactionalEventListener` | **Después del commit** (fase por defecto) | El pago ya está guardado; maneja el error en el listener |
| `+ @Async` | En un pool de hilos (necesita `@EnableAsync`) | No afecta en absoluto al publicador |

> **Regla práctica:** los efectos secundarios que hablan con el mundo exterior (correos, facturas, otros servicios) → `@TransactionalEventListener` + `@Async`. Si no, puedes escribirle a un cliente sobre un pedido que se revirtió.

## De eventos en memoria a Kafka

Los eventos de Spring viven **dentro de una JVM**: si el servidor se cae después del commit pero antes de que corra el listener, el evento se pierde. Para reacciones críticas u **otros microservicios**, publica en un broker (Kafka, RabbitMQ). Es la misma idea de Observer, distribuida, durable y asíncrona.

## Observers que ya usas

| Dónde | Observer |
| --- | --- |
| Spring | `ApplicationEventPublisher`, `@EventListener`, `ApplicationListener`, `ContextRefreshedEvent` |
| JPA | Listeners de entidad `@PostPersist`, `@PreUpdate` |
| Java Beans | `PropertyChangeListener` / `PropertyChangeSupport` |
| Streams reactivos | `Flow.Publisher` / `Subscriber`, `Flux` de Reactor |
| Mensajería | Topics y consumer groups de Kafka (pub/sub distribuido) |

## Ventajas

- **Bajo acoplamiento:** el sujeto no depende de sus observadores.
- **Abierto/cerrado:** una reacción nueva = un listener nuevo; el publicador nunca cambia.
- **Equipos independientes:** cada listener pertenece al equipo dueño de ese tema.
- **Respuesta rápida:** las reacciones lentas pueden ejecutarse de forma asíncrona.

## Desventajas

- **Flujo oculto:** leer `markPaid()` no te dice todo lo que pasa.
- **Sin orden garantizado** entre listeners.
- **El manejo de errores es más difícil:** los fallos asíncronos no llegan al llamador.
- **Fugas de memoria** en implementaciones clásicas si los observadores nunca se dan de baja.
- **Los eventos en memoria se pueden perder** ante una caída.

## Cuándo usarlo

- ✅ Un evento, **muchas reacciones independientes** (notificaciones, auditoría, invalidación de caché, analítica).
- ✅ Quieres módulos que no dependan entre sí.
- ✅ El publicador no necesita los resultados de las reacciones.
- ❌ Los pasos deben ejecutarse en un orden estricto y el llamador necesita sus respuestas: llámalos directamente u orquesta (Facade).

## Errores comunes

1. Enviar correos o llamar APIs externas en un `@EventListener` simple (se ejecuta antes del commit).
2. Esperar que `@Async` funcione sin `@EnableAsync`.
3. Listeners que dependen de que otros listeners se ejecuten primero.
4. Meter muchos datos (entidades) en el evento en lugar de IDs/valores inmutables.
5. Usar eventos en memoria para cosas que nunca se deben perder.

## Patrones relacionados

- **Mediator:** centraliza la comunicación; Observer la distribuye.
- **Chain of Responsibility:** un manejador procesa la petición; en Observer la reciben *todos* los observadores.
- **Command:** los eventos se pueden guardar y reproducir como comandos (event sourcing).

## Puntos clave

- Observer = **publica una vez, reacciona cada suscriptor**.
- El sujeto solo conoce la **interfaz de listener / tipo de evento**.
- En Spring: `publishEvent` + `@EventListener` / `@TransactionalEventListener` + `@Async`.
- Efectos secundarios → **después del commit**; críticos o entre servicios → **un broker de mensajes**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
