# Facade

> **In one sentence:** give a complex subsystem **one simple entry point**, so clients don't need to know (or repeat) how its parts work together.

**Category:** structural

## The problem

Placing an order in your shop involves several services, in a specific order:

1. `InventoryService.reserve(items)`
2. `PaymentService.charge(customer, total)` — and if it fails, `inventory.release(items)`
3. `OrderRepository.save(…)`
4. `ShippingService.schedule(order)`
5. `NotificationService.sendConfirmation(order)`

The REST controller does it. Then the nightly batch job for subscriptions does it too. Then the admin tool. **Three copies** of the same orchestration, and when someone forgets the compensation step in one of them, you sell stock you don't have.

## The solution

Create one class whose job is to **know the subsystem**: which classes to call, in which order, and how to undo a step when something fails. It exposes a **small, high-level API** (`placeOrder(cart, customer)`), and every client uses it.

The subsystem classes don't change, and they don't know the facade exists.

![Left: three clients wired to four services with twelve tangled lines. Right: the same clients call one facade that talks to the services](facade.svg)

## The structure

Press **Play**:

```widget
{ "type": "uml", "src": "facade-uml.json" }
```

## See it in action

```widget
{ "type": "flow", "src": "facade-flow.json" }
```

## Example: a checkout facade

```java
@Service
public class CheckoutFacade {

    private final InventoryService inventory;
    private final PaymentService payments;
    private final OrderRepository orders;
    private final ShippingService shipping;
    private final NotificationService notifications;

    // constructor injection omitted

    @Transactional
    public Confirmation placeOrder(Cart cart, Customer customer) {
        inventory.reserve(cart.items());

        Payment payment;
        try {
            payment = payments.charge(customer, cart.total());
        } catch (PaymentException e) {
            inventory.release(cart.items());      // compensation, in ONE place
            throw e;
        }

        Order order = orders.save(Order.from(cart, customer, payment));
        shipping.schedule(order);
        notifications.sendConfirmation(order);
        return Confirmation.of(order);
    }
}
```

Every client becomes trivial:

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

## Facades you already use

| Facade | What it hides |
| --- | --- |
| **SLF4J** (*Simple Logging **Facade** for Java*) | Logback, Log4j2, java.util.logging |
| **`JdbcTemplate`** | Connections, statements, result sets, exception translation, closing resources |
| **`RestClient` / `RestTemplate`** | HTTP connections, serialization, error handling |
| **`JavaMailSender`** | Sessions, transports, MIME messages |
| **Application services** (`@Service`) | The orchestration of domain services and repositories for a use case |
| **API Gateway / Backend for Frontend** | Several microservices behind one endpoint (facade at the architecture level) |

## Facade vs. Adapter vs. Mediator

| | Facade | Adapter | Mediator |
| --- | --- | --- | --- |
| Goal | **Simplify** a subsystem | **Make one interface fit** another | **Coordinate** objects that talk to each other |
| Wraps | Many classes | Usually one class | — (colleagues talk *through* it) |
| Subsystem knows about it? | ❌ | ❌ | ✅ (colleagues call the mediator) |
| New interface? | ✅ simpler | ❌ an existing, expected one | ✅ |

## Advantages

- **Simplicity:** clients call one method instead of learning five services.
- **No duplicated orchestration:** the order of the steps and the compensation live in one place.
- **Loose coupling:** clients depend on one class; the subsystem can change behind it.
- **Readable code:** the facade method reads like the business process.
- **Layering:** a natural boundary between the web layer and the domain.

## Disadvantages

- **God object risk:** a facade that keeps growing (orders, refunds, reports, admin…) becomes the biggest class in the system.
- **Business logic creep:** rules that belong in the domain end up in the facade.
- **Extra indirection** when the subsystem is already simple.

## When to use it

- ✅ A **use case** needs several collaborators in a fixed order.
- ✅ Several clients (REST, messaging, jobs) repeat the same orchestration.
- ✅ You want to **hide a library or a legacy subsystem** behind a smaller API.
- ✅ Mobile/web clients need one call instead of many (**BFF**).
- ❌ The subsystem is one or two simple classes: call them directly.

## Common mistakes

1. One giant facade for the whole application. Split it **by use case or area**.
2. Moving domain rules ("VIP customers get free shipping") into the facade.
3. Forbidding direct access to the subsystem when advanced clients really need it.
4. Making the facade a thin pass-through that adds no simplification.

## Related patterns

- **Adapter:** also wraps, but to change an interface, not to simplify many.
- **Abstract Factory:** can create the subsystem objects the facade uses.
- **Singleton:** usually one facade instance is enough (a Spring bean).
- **Mediator:** centralizes communication *between* the parts, not *in front* of them.

## Key takeaways

- Facade = **one simple door** to a complex subsystem.
- It **orchestrates**; the subsystem still does the work.
- Removes duplicated orchestration and **centralizes compensation**.
- SLF4J, `JdbcTemplate` and API gateways are facades.
- Keep it **focused**: per use case, no business rules.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
