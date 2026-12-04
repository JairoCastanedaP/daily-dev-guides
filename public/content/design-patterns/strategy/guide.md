# Strategy

> **In one sentence:** put each variant of an algorithm in its own class behind **one interface**, and **choose the one you need at runtime**.

**Category:** behavioral · **Also known as:** Policy

## The problem

Shipping cost depends on the option the customer chooses:

```java
public Money shippingCost(Order order, Option option) {
    switch (option) {
        case STANDARD: return Money.of(5_000).plus(order.weightKg() * 1_000);
        case EXPRESS:  return Money.of(12_000).plus(order.weightKg() * 3_000);
        case PICKUP:   return Money.ZERO;
        case FREE_OVER_200K:
            return order.subtotal().isGreaterThan(Money.of(200_000))
                    ? Money.ZERO
                    : Money.of(5_000).plus(order.weightKg() * 1_000);  // duplicated!
        // next month: SAME_DAY, INTERNATIONAL, BLACK_FRIDAY…
    }
    throw new IllegalArgumentException("Unknown option " + option);
}
```

Every new option edits the same method, the cases duplicate logic, and testing one rule means going through the whole switch.

## The solution

Each branch becomes a class that implements a **strategy interface**. A **context** object keeps the strategies and simply **delegates** to the chosen one. Same input, same interface, different algorithm.

![A map with three routes from the warehouse to the customer: standard, express and store pickup; each lights up with its time and cost](strategy.svg)

## The structure

Press **Play**:

```widget
{ "type": "uml", "src": "strategy-uml.json" }
```

## See it in action

The customer switches from express to store pickup, and only the strategy changes:

```widget
{ "type": "flow", "src": "strategy-flow.json" }
```

## Example: shipping strategies with Spring

```java
public interface ShippingStrategy {
    Option option();                 // which option it handles
    Money cost(Order order);
}

@Component
class StandardShipping implements ShippingStrategy {
    public Option option() { return Option.STANDARD; }
    public Money cost(Order order) { return Money.of(5_000).plus(order.weightKg() * 1_000); }
}

@Component
class ExpressShipping implements ShippingStrategy {
    public Option option() { return Option.EXPRESS; }
    public Money cost(Order order) { return Money.of(12_000).plus(order.weightKg() * 3_000); }
}

@Component
class StorePickup implements ShippingStrategy {
    public Option option() { return Option.PICKUP; }
    public Money cost(Order order) { return Money.ZERO; }
}

// The context
@Service
public class ShippingCalculator {

    private final Map<Option, ShippingStrategy> strategies;

    public ShippingCalculator(List<ShippingStrategy> all) {      // Spring injects every implementation
        this.strategies = all.stream()
                .collect(Collectors.toMap(ShippingStrategy::option, s -> s));
    }

    public Money cost(Order order, Option option) {
        ShippingStrategy strategy = strategies.get(option);
        if (strategy == null) throw new IllegalArgumentException("Unsupported option " + option);
        return strategy.cost(order);
    }
}
```

A new option (same-day delivery) = **one new `@Component`**. `ShippingCalculator` never changes.

## Strategies as lambdas

If a strategy is a **functional interface** (one abstract method), a lambda is a complete strategy:

```java
ShippingStrategy pickup = order -> Money.ZERO;

// The most famous strategy in the JDK: Comparator
orders.sort(Comparator.comparing(Order::total).reversed());   // the sorting algorithm is fixed,
                                                              // the comparison strategy is passed in
```

| Use a class when… | Use a lambda when… |
| --- | --- |
| It has dependencies (repositories, clients) | It's a one-line rule |
| It needs its own tests and a name | It's local to one place |
| It's a Spring bean discovered automatically | It's passed as a parameter (`Comparator`, `Predicate`) |

## Strategies you already use

| Where | Strategy |
| --- | --- |
| `Comparator` | How to compare two objects for `sort`, `TreeMap`, `max`… |
| `ThreadPoolExecutor` | `RejectedExecutionHandler`: what to do when the queue is full |
| Spring Security | `PasswordEncoder` (BCrypt, Argon2…) |
| Spring | `TaskExecutor`, `CacheManager`, `ResourceLoader` implementations |
| Spring Retry / Resilience4j | Back-off strategies (fixed, exponential) |

## Strategy vs. similar patterns

| | Strategy | Template Method | State |
| --- | --- | --- | --- |
| Mechanism | **Composition**: swap an object | **Inheritance**: override steps | Composition: the state object changes |
| What varies | The **whole** algorithm | **Some steps** of a fixed algorithm | Behavior according to the **current state** |
| Who decides | The **client** / configuration | The **subclass** you instantiate | The **states themselves** (transitions) |
| When | Runtime | Compile time | Runtime, automatically |

## Advantages

- **Open/Closed:** new algorithms without touching the context.
- **No conditionals:** the `switch` disappears.
- **Testable:** each algorithm is tested alone with simple inputs/outputs.
- **Runtime flexibility:** choose by user input, configuration, A/B tests or feature flags.
- **Reuse:** the same strategy can be used by several contexts.

## Disadvantages

- **More classes** (mitigated with lambdas).
- **Clients must know the options** to choose one.
- **Overkill for two stable cases:** an `if` is clearer.
- **Common data:** if every strategy needs lots of context data, the interface can become awkward.

## When to use it

- ✅ Several variants of an **algorithm** (prices, fees, shipping, sorting, routing, retries, validations by country).
- ✅ A growing `switch`/`if` on a type.
- ✅ You need to choose the behavior **at runtime** or by configuration.
- ❌ Only two simple variants that won't change.

## Common mistakes

1. Keeping a `switch` in the context to **create** the strategy (use a map, injection or a factory).
2. Strategies that know each other or share mutable state.
3. Putting the selection logic inside each strategy *and* in the client.
4. Creating an interface "just in case" for a single algorithm.

## Related patterns

- **State:** same structure; states change themselves.
- **Template Method:** inheritance-based alternative for varying steps.
- **Factory Method / Abstract Factory:** often used to create the right strategy.
- **Decorator:** changes an object's *skin*; Strategy changes its *guts*.

## Key takeaways

- Strategy = **one interface, one class per algorithm, chosen at runtime**.
- The **context delegates**; no `switch`.
- In Spring, inject `List`/`Map` of strategies; adding one = adding a bean.
- Lambdas are strategies: `Comparator` is the classic example.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
