# SOLID Principles

> **In one sentence:** five design principles that keep object-oriented code easy to change, test and understand.

The acronym was popularized by Robert C. Martin ("Uncle Bob"). None of the principles is new or magic: they all fight the same enemy, **code that is hard to change**. Every design pattern in this section applies one or more of them, so this is the best place to start.

![The five SOLID principles: Single responsibility, Open/closed, Liskov substitution, Interface segregation and Dependency inversion](solid.svg)

| Letter | Principle | In plain words | Smell it fixes |
| --- | --- | --- | --- |
| **S** | Single Responsibility | One class, one reason to change | "God classes" with 1,000+ lines |
| **O** | Open/Closed | Add new behavior with new code | `if/else` or `switch` that grows with every case |
| **L** | Liskov Substitution | A subtype must keep its parent's promises | Subclasses that throw `UnsupportedOperationException` |
| **I** | Interface Segregation | Small interfaces, one per client | Interfaces with 20 methods that nobody uses fully |
| **D** | Dependency Inversion | Depend on abstractions, not on details | `new StripeClient()` inside business code |

## S — Single Responsibility Principle

> A class should have **only one reason to change**.

A "reason to change" is usually **a person or a team** who can ask you for changes: the business, the DBA, marketing, finance. If two of them can force you to edit the same class, it has two responsibilities.

**Before:** one service does everything.

```java
@Service
public class OrderService {

    public Order placeOrder(OrderRequest request) {
        if (request.amount().compareTo(MAX) > 0) {                 // business rules
            throw new BusinessException("Amount too high");
        }
        Order order = jdbcTemplate.update("INSERT INTO orders ...");  // persistence
        mailSender.send(buildHtmlEmail(order));                      // notifications
        pdfWriter.write(buildInvoice(order));                        // invoices
        return order;
    }
    // + 900 more lines…
}
```

Press **Play** and watch the class split by reason to change:

```widget
{ "type": "uml", "src": "srp-uml.json" }
```

> **Tip:** describe the class in one sentence. If you need the word **"and"** ("it validates *and* saves *and* sends emails"), it probably has several responsibilities.

## O — Open/Closed Principle

> Software should be **open for extension** but **closed for modification**.

You should be able to add a new case **by writing new code**, not by editing code that already works (and that is already tested and in production).

**Before:** every new discount means editing the same method.

```java
public Money total(Cart cart) {
    Money subtotal = cart.subtotal();
    if (cart.customerType() == REGULAR) {
        return subtotal;
    } else if (cart.customerType() == VIP) {
        return subtotal.multiply(0.90);
    } else if (cart.customerType() == EMPLOYEE) {   // added last month
        return subtotal.multiply(0.80);
    }                                               // Black Friday? Edit again…
    return subtotal;
}
```

**After:** the part that varies goes behind an interface. A new discount is a **new class**:

```widget
{ "type": "uml", "src": "ocp-dip-uml.json" }
```

> This diagram shows **two** principles at once: the interface makes the checkout **open/closed** (O), and the arrow pointing to the abstraction is **dependency inversion** (D). It is also the **Strategy** pattern, which you'll study later.

## L — Liskov Substitution Principle

> Objects of a subtype must be usable **anywhere** the parent type is expected, **without surprises**.

Inheritance is a promise: "a `GiftCard` **is a** `PaymentMethod`". If the child breaks that promise, every piece of code that trusts the parent can fail.

```java
public abstract class PaymentMethod {
    public abstract void charge(Money amount);
    public abstract void refund(Money amount);
}

public class GiftCard extends PaymentMethod {
    public void charge(Money amount) { /* ok */ }

    public void refund(Money amount) {
        throw new UnsupportedOperationException("Gift cards can't be refunded"); // ❌ broken promise
    }
}

// Somewhere else, written for PaymentMethod:
order.paymentMethod().refund(order.total());   // 💥 explodes only with gift cards
```

**Fix:** model the real capabilities. Only the methods that can be refunded promise it:

```java
public interface PaymentMethod { void charge(Money amount); }
public interface Refundable   { void refund(Money amount); }

public class CreditCard implements PaymentMethod, Refundable { … }
public class GiftCard   implements PaymentMethod { … }   // no false promise
```

Rules of thumb for a well-behaved subtype:

- Don't **throw new exceptions** that the parent doesn't declare.
- Don't **ask for more** (stricter preconditions, e.g. "amount must be > 100").
- Don't **give less** (weaker postconditions, e.g. returning `null` where the parent never does).

> **Real example in the JDK:** `List.of(1, 2, 3).add(4)` throws `UnsupportedOperationException`. An immutable list "is a" `List`, but it can't keep the `add()` promise. Useful, but a known LSP compromise.

## I — Interface Segregation Principle

> Clients should not be forced to depend on **methods they don't use**.

A "fat" interface couples everyone to everything: if the report only reads orders, why can it call `cancel()`? And why does its test need a fake with 15 methods?

```java
public interface OrderOperations {          // ❌ one interface for all clients
    Order findById(Long id);
    List<Order> findAll();
    Order save(Order order);
    void cancel(Long id);
    void refund(Long id);
    byte[] exportCsv();
}
```

Split it by client:

```widget
{ "type": "uml", "src": "isp-uml.json" }
```

## D — Dependency Inversion Principle

> High-level modules should not depend on low-level modules. **Both should depend on abstractions.**

The **business code** (high level) defines the interface it needs (`PaymentGateway`). The **technical details** (low level: Stripe, PayPal, a fake) implement it. The dependency arrow is **inverted**: the details now point to the business, not the other way around.

```java
public interface PaymentGateway {            // owned by the business code
    PaymentResult charge(Order order);
}

@Component
class StripeGateway implements PaymentGateway { … }   // a detail

@Service
class CheckoutService {
    private final PaymentGateway gateway;    // ✅ abstraction, not Stripe

    CheckoutService(PaymentGateway gateway) { // constructor injection
        this.gateway = gateway;
    }
}
```

Who creates `StripeGateway` then? **Spring.** That is *inversion of control*:

```widget
{ "type": "flow", "src": "dip-flow.json" }
```

> **DIP vs. DI:** *Dependency Inversion* is the design principle (depend on abstractions). *Dependency Injection* is a technique to apply it (someone else passes you the dependency). Spring's container does the injection for you.

## SOLID in a Spring Boot application

| Principle | Where you see it in Spring |
| --- | --- |
| S | `@RestController`, `@Service` and `@Repository` each with one job |
| O | Add a new `@Component` that implements an interface; inject `List<DiscountPolicy>` to get them all |
| L | Spring Data repositories: any `JpaRepository` implementation works where `CrudRepository` is expected |
| I | `CrudRepository`, `PagingAndSortingRepository`, `JpaRepository`: small interfaces you combine |
| D | Constructor injection of interfaces everywhere |

## Advantages

- **Change is cheaper:** a change touches one small class instead of a giant one.
- **Testable:** dependencies on interfaces can be replaced by fakes in unit tests.
- **Readable:** small classes with clear names explain what the system does.
- **Parallel work:** two developers rarely edit the same file.

## When NOT to push it

- **Over-engineering:** an interface with a single implementation "just in case" adds files, not value. Add the abstraction when the second case (or a test) really needs it.
- **Tiny scripts and prototypes:** speed matters more than flexibility.
- **Splitting too much:** 40 one-method classes are as hard to follow as one big class. Aim for **high cohesion**, not for the smallest possible class.

## Common mistakes

1. Confusing SRP with "one method per class".
2. Creating `IOrderService` / `OrderServiceImpl` pairs for everything, without a real second implementation.
3. Using inheritance to reuse code when the child can't keep the parent's promises (breaks LSP). Prefer **composition**.
4. Field injection with `@Autowired` on private fields: it hides dependencies and makes tests harder. Use the constructor.
5. Letting the business interface leak technical types (`StripeChargeResponse` in `PaymentGateway`).

## Key takeaways

- **S:** one reason to change per class.
- **O:** new behavior = new class behind an interface.
- **L:** a subtype must be a drop-in replacement for its parent.
- **I:** small interfaces per client.
- **D:** business code depends on abstractions; Spring injects the details.
- Use SOLID as a **compass**, not as a law: simplicity first.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
