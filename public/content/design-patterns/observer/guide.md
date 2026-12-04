# Observer

> **In one sentence:** when something happens in one object (the **subject**), every object that **subscribed** to it (the **observers**) is notified automatically, without the subject knowing who they are.

**Category:** behavioral · **Also known as:** Publish/Subscribe, Listener, Event

## The problem

When an order is paid, several things must happen:

```java
@Transactional
public void markPaid(long orderId) {
    Order order = orders.markPaid(orderId);
    emailService.sendConfirmation(order);      // marketing
    inventoryService.markSold(order);          // warehouse
    invoiceService.issue(order);               // finance
    analyticsService.track(order);             // data team
    loyaltyService.addPoints(order);           // added last week…
}
```

`OrderService` now depends on **five** services owned by five teams. Every new reaction edits this method. If analytics is slow, the customer waits. If the email server fails, **the payment is rolled back**.

## The solution

The subject only **announces** what happened. Whoever is interested **subscribes** and reacts on its own. The subject knows nothing about them except that they implement a listener interface (or, in Spring, that they listen to an event type).

![An OrderPaid event spreads like a ripple; each subscribed listener lights up when the ripple reaches it](observer.svg)

## The structure

Press **Play**:

```widget
{ "type": "uml", "src": "observer-uml.json" }
```

## See it in action

```widget
{ "type": "flow", "src": "observer-flow.json" }
```

## Example 1: classic Observer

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
        listeners.forEach(l -> l.onPaid(order));     // notify everyone
    }
}

orderService.subscribe(order -> emails.sendConfirmation(order));
orderService.subscribe(order -> inventory.markSold(order));
```

## Example 2: the Spring way (what you'll actually write)

Spring's application context **is** the subject: any bean publishes, any bean listens.

```java
public record OrderPaid(long orderId, Money total) { }          // the event: a simple record

@Service
public class OrderService {
    private final ApplicationEventPublisher events;

    @Transactional
    public void markPaid(long orderId) {
        Order order = orders.markPaid(orderId);
        events.publishEvent(new OrderPaid(order.id(), order.total()));   // announce, that's all
    }
}

@Component
class ConfirmationEmailListener {
    @TransactionalEventListener          // only AFTER the transaction commits
    @Async                               // in another thread: doesn't slow the payment
    void on(OrderPaid event) {
        emails.sendConfirmation(event.orderId());
    }
}

@Component
class LoyaltyListener {
    @EventListener                       // same thread, inside the transaction
    void on(OrderPaid event) {
        loyalty.addPoints(event.orderId(), event.total());
    }
}
```

| Annotation | When it runs | If it fails |
| --- | --- | --- |
| `@EventListener` | Immediately, **same thread**, inside the publisher's transaction | The exception reaches the publisher → **rollback** |
| `@TransactionalEventListener` | **After commit** (default phase) | The payment is already saved; handle the error in the listener |
| `+ @Async` | In a thread pool (needs `@EnableAsync`) | Doesn't affect the publisher at all |

> **Rule of thumb:** side effects that talk to the outside world (emails, invoices, other services) → `@TransactionalEventListener` + `@Async`. Otherwise you can email a customer about an order that was rolled back.

## From in-memory events to Kafka

Spring events live **inside one JVM**: if the server crashes after the commit but before the listener runs, the event is lost. For critical reactions or **other microservices**, publish to a broker (Kafka, RabbitMQ). It's the same Observer idea, distributed, durable and asynchronous.

## Observers you already use

| Where | Observer |
| --- | --- |
| Spring | `ApplicationEventPublisher`, `@EventListener`, `ApplicationListener`, `ContextRefreshedEvent` |
| JPA | `@PostPersist`, `@PreUpdate` entity listeners |
| Java Beans | `PropertyChangeListener` / `PropertyChangeSupport` |
| Reactive streams | `Flow.Publisher` / `Subscriber`, Reactor `Flux` |
| Messaging | Kafka topics and consumer groups (distributed pub/sub) |

## Advantages

- **Loose coupling:** the subject doesn't depend on its observers.
- **Open/Closed:** a new reaction = a new listener; the publisher never changes.
- **Independent teams:** each listener belongs to the team that owns that concern.
- **Responsiveness:** slow reactions can run asynchronously.

## Disadvantages

- **Hidden flow:** reading `markPaid()` doesn't tell you everything that happens.
- **No guaranteed order** between listeners.
- **Error handling is harder:** async failures don't reach the caller.
- **Memory leaks** in classic implementations if observers never unsubscribe.
- **In-memory events can be lost** on a crash.

## When to use it

- ✅ One event, **many independent reactions** (notifications, audit, cache invalidation, analytics).
- ✅ You want modules that don't depend on each other.
- ✅ The publisher doesn't need the reactions' results.
- ❌ The steps must run in a strict order and the caller needs their answers: call them directly or orchestrate (Facade).

## Common mistakes

1. Sending emails or calling external APIs in a plain `@EventListener` (runs before the commit).
2. Expecting `@Async` to work without `@EnableAsync`.
3. Listeners that depend on other listeners running first.
4. Putting a lot of data (entities) in the event instead of IDs/immutable values.
5. Using in-memory events for things that must never be lost.

## Related patterns

- **Mediator:** centralizes communication; Observer distributes it.
- **Chain of Responsibility:** one handler processes the request; in Observer *all* observers receive it.
- **Command:** events can be stored and replayed like commands (event sourcing).

## Key takeaways

- Observer = **publish once, everyone subscribed reacts**.
- The subject knows only the **listener interface / event type**.
- In Spring: `publishEvent` + `@EventListener` / `@TransactionalEventListener` + `@Async`.
- Side effects → **after commit**; critical or cross-service → **a message broker**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
