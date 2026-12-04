# Builder

> **In one sentence:** build a complex object **step by step** with named methods, and get a **valid, immutable** result at the end.

**Category:** creational

## The problem

An order has two required values (customer and items) and many optional ones: discount code, gift wrap, shipping address, notes, priority… The classic solution is a **telescoping constructor**:

```java
new Order(42, items);
new Order(42, items, "SUMMER10");
new Order(42, items, "SUMMER10", true);
new Order(42, items, null, false, null, "Leave at the door", Priority.HIGH);   // 😵
```

Problems:

- **Unreadable:** what do `null`, `false` and `true` mean?
- **Error-prone:** two `String` parameters can be swapped and the compiler won't notice.
- **The setter alternative is worse:** `new Order()` + 7 setters creates a **half-built, mutable** object that can be used before it's valid.

## The solution

A separate object, the **builder**, collects the values one by one with **named methods**. At the end, `build()` **validates** everything and creates the real object in one shot.

![Each builder call drops a part into the package; build() closes it and locks it as an immutable order](builder.svg)

## The structure

Press **Play**:

```widget
{ "type": "uml", "src": "builder-uml.json" }
```

## See it in action

```widget
{ "type": "flow", "src": "builder-flow.json" }
```

## Example: an immutable order

```java
public final class Order {

    private final long customerId;
    private final List<Item> items;
    private final String discountCode;     // optional
    private final boolean giftWrap;        // optional, default false

    private Order(Builder b) {             // private: only the builder can call it
        this.customerId = b.customerId;
        this.items = List.copyOf(b.items); // defensive, immutable copy
        this.discountCode = b.discountCode;
        this.giftWrap = b.giftWrap;
    }

    public static Builder builder() { return new Builder(); }

    // getters only, no setters…

    public static final class Builder {
        private long customerId;
        private final List<Item> items = new ArrayList<>();
        private String discountCode;
        private boolean giftWrap;

        private Builder() { }

        public Builder customer(long id)          { this.customerId = id; return this; }
        public Builder item(String sku, int qty)  { items.add(new Item(sku, qty)); return this; }
        public Builder discount(String code)      { this.discountCode = code; return this; }
        public Builder giftWrap()                 { this.giftWrap = true; return this; }

        public Order build() {
            if (customerId <= 0) throw new IllegalStateException("customer is required");
            if (items.isEmpty()) throw new IllegalStateException("an order needs at least one item");
            return new Order(this);
        }
    }
}
```

Using it:

```java
Order order = Order.builder()
        .customer(42)
        .item("SKU-COFFEE", 2)
        .item("SKU-MUG", 1)
        .discount("SUMMER10")
        .build();
```

> **Two tips:** put the **required** values in `builder(customerId)` if you want the compiler to force them, and validate **cross-field rules** (e.g. "gift wrap requires a shipping address") in `build()`.

## With Lombok

Lombok generates the builder at compile time:

```java
@Builder
@Getter
public class Order {
    private final long customerId;
    @Singular private final List<Item> items;        // generates item(…) and items(…)
    private final String discountCode;
    @Builder.Default private final Priority priority = Priority.NORMAL;
}

Order order = Order.builder().customerId(42).item(coffee).build();
```

Lombok doesn't validate for you: add the checks in a custom `build()` or with Bean Validation.

## Builders you already use

| API | Example |
| --- | --- |
| `StringBuilder` | `new StringBuilder().append("Hi ").append(name).toString()` |
| Java HTTP client | `HttpRequest.newBuilder(uri).header("Accept", "application/json").GET().build()` |
| Streams | `Stream.<String>builder().add("a").add("b").build()` |
| Spring MVC | `ResponseEntity.status(201).header("Location", url).body(dto)` |
| Spring | `UriComponentsBuilder.fromPath("/orders/{id}").buildAndExpand(id)` |
| Spring WebFlux | `WebClient.builder().baseUrl(url).defaultHeader(…).build()` |

## Builders in tests: test data builders

```java
class OrderTestData {
    static Order.Builder anOrder() {
        return Order.builder()             // sensible defaults
                .customer(1)
                .item("SKU-DEFAULT", 1);
    }
}

@Test
void appliesTheDiscount() {
    Order order = anOrder().discount("SUMMER10").build();   // only what matters for THIS test
    assertThat(pricing.total(order)).isEqualTo(new Money("90.00"));
}
```

## Advantages

- **Readable:** every value has a name; the code reads like a sentence.
- **Safe:** validation in `build()` means invalid objects can't exist.
- **Immutable results:** final fields, no setters, safe to share between threads.
- **Flexible:** optional values in any order; defaults in one place.

## Disadvantages

- **More code:** a second class with duplicated fields (Lombok helps).
- **Overkill for small objects:** for 2–3 required fields, a constructor or a `record` is clearer.
- **Missing required values are detected at runtime,** not at compile time (unless you pass them to `builder(…)`).

## When to use it

- ✅ Objects with **4+ parameters**, especially optional ones or several of the same type.
- ✅ **Immutable** domain objects and value objects.
- ✅ Configuration objects and **HTTP requests**.
- ✅ **Test data**.
- ❌ Simple data carriers with few required fields: use a `record`.

## Common mistakes

1. Builder methods that don't `return this` (no chaining).
2. No validation in `build()`: you just moved the problem.
3. Keeping setters on the product, so it's not really immutable.
4. Exposing the internal list from the builder without a defensive copy.
5. Reusing the same builder instance to build two objects by accident.

## Related patterns

- **Abstract Factory** returns a product immediately; **Builder** constructs it step by step.
- **Composite:** builders are useful to create tree structures.
- **Prototype:** `toBuilder()` (Lombok) creates a builder pre-filled with an existing object's values.

## Key takeaways

- Builder replaces **telescoping constructors** and half-built objects.
- **Named, chainable methods** + **validation in `build()`** + **private constructor**.
- The result is **complete, valid and immutable**.
- Lombok's `@Builder` removes the boilerplate; you still own the validation.
- Great for **test data**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
