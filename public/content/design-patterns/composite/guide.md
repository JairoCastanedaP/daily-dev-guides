# Composite

> **In one sentence:** build **tree structures** where a group implements the same interface as a single element, so clients treat **one item and a whole group the same way**.

**Category:** structural

## The problem

Marketing launches **bundles**: a *Home-office bundle* with a laptop and an *Accessories pack*, which itself contains a mouse and a keyboard. Each bundle has its own discount.

The first version had a `Bundle` class with a `List<Product>`. Then someone needed a bundle **inside** a bundle, and the code filled up with checks:

```java
for (Object item : cart.items()) {
    if (item instanceof Product p) {
        total = total.plus(p.price());
    } else if (item instanceof Bundle b) {
        for (Object child : b.items()) {
            if (child instanceof Product p) { … }
            else if (child instanceof Bundle inner) { … }   // and a third level?
        }
    }
}
```

The same mess appears in shipping (weight), invoices (lines) and stock (reservation).

## The solution

One interface for **everything you can put in a cart**. A product implements it. A bundle implements it **too**, and **contains a list of that same interface**, so it can hold products or other bundles, at any depth. Each operation of the bundle simply asks its children and combines the answers: **recursion** does the rest.

![A tree: the leaves have prices and the sums bubble up through the bundles, each applying its discount](composite.svg)

## The structure

Notice the two arrows between `Bundle` and `CatalogItem`: it **implements** the interface and **contains** items of it. Press **Play**:

```widget
{ "type": "uml", "src": "composite-uml.json" }
```

## See it in action

```widget
{ "type": "flow", "src": "composite-flow.json" }
```

## Example: products and bundles

```java
// Component
public sealed interface CatalogItem permits Product, Bundle {
    String name();
    Money price();
    Weight weight();
}

// Leaf
public record Product(String name, Money price, Weight weight) implements CatalogItem { }

// Composite
public final class Bundle implements CatalogItem {

    private final String name;
    private final Percent discount;
    private final List<CatalogItem> children = new ArrayList<>();

    public Bundle(String name, Percent discount) {
        this.name = name;
        this.discount = discount;
    }

    public Bundle add(CatalogItem item) {
        if (item == this || (item instanceof Bundle b && b.contains(this))) {
            throw new IllegalArgumentException("A bundle can't contain itself");
        }
        children.add(item);
        return this;
    }

    public String name() { return name; }

    public Money price() {                                   // recursive
        Money sum = children.stream().map(CatalogItem::price).reduce(Money.ZERO, Money::plus);
        return sum.minus(discount.of(sum));
    }

    public Weight weight() {                                 // recursive too
        return children.stream().map(CatalogItem::weight).reduce(Weight.ZERO, Weight::plus);
    }

    private boolean contains(CatalogItem item) {
        return children.stream().anyMatch(c -> c == item || (c instanceof Bundle b && b.contains(item)));
    }
}
```

Building the tree and using it:

```java
Bundle accessories = new Bundle("Accessories pack", Percent.of(5))
        .add(new Product("Mouse", Money.of(25), Weight.grams(90)))
        .add(new Product("Keyboard", Money.of(45), Weight.grams(600)));

Bundle homeOffice = new Bundle("Home-office bundle", Percent.of(10))
        .add(new Product("Laptop", Money.of(800), Weight.kg(1.8)))
        .add(accessories);                       // a bundle inside a bundle

Money total = cart.items().stream()              // no instanceof anywhere
        .map(CatalogItem::price)
        .reduce(Money.ZERO, Money::plus);        // $779.85 for the home-office bundle
```

> **Java 17+ tip:** a `sealed` interface documents that there are exactly two kinds of items (leaf and composite) and lets `switch` check exhaustiveness when you *do* need to distinguish them.

## Transparency vs. safety: where does `add()` go?

| Option | `add()` declared in | Pros | Cons |
| --- | --- | --- | --- |
| **Safety** ✅ (common in Java) | Only `Bundle` | Can't call `add()` on a product | Client must know it has a `Bundle` to add children |
| **Transparency** (classic GoF) | `CatalogItem` | Fully uniform interface | Leaves must throw `UnsupportedOperationException` (breaks LSP) |

## Composites you already use

| Where | Composite |
| --- | --- |
| Swing/AWT | `Container` contains `Component`s, and is itself a `Component` |
| File systems | A directory contains files and directories (`java.nio.file.Files.walk` traverses the tree) |
| XML/HTML DOM | `Node` with child `Node`s |
| Spring | `CompositeCacheManager`, `CompositePropertySource`, `HandlerMethodArgumentResolverComposite` |
| Spring Boot Actuator | `CompositeHealthContributor`: the health of a group is the combination of its members' health |
| Security | Roles that contain permissions and other roles |

## Advantages

- **Uniform treatment:** clients don't care whether they have one item or a whole tree.
- **No type checks:** the polymorphic call replaces `instanceof` chains.
- **Any depth** for free, thanks to recursion.
- **Open/Closed:** new kinds of items (a "gift card" leaf, a "subscription" composite) fit without changing clients.

## Disadvantages

- **Overly general interface:** operations that don't make sense for leaves or composites tempt you into dummy implementations.
- **Hard to restrict structure:** "a bundle can't contain gift cards" needs extra validation.
- **Recursion risks:** cycles cause infinite loops; very deep trees can overflow the stack.
- **Performance:** recalculating big trees on every call may need caching.

## When to use it

- ✅ Your data is a **part-whole hierarchy**: bundles, menus, org charts, folders, categories, permission groups, UI trees.
- ✅ Clients should handle **single elements and groups the same way**.
- ✅ The depth of the tree is not fixed.
- ❌ The structure is flat, or groups and items really need different operations.

## Common mistakes

1. Keeping `instanceof` checks in the client: the interface is missing an operation.
2. Allowing cycles (a bundle that contains itself).
3. Exposing the internal mutable list of children.
4. Putting `add()` in the component and letting leaves silently ignore it.
5. Mixing tree navigation (parent links) with business logic without need.

## Related patterns

- **Decorator:** also "implements and holds the same interface", but wraps **one** object to add behavior.
- **Iterator / Visitor:** traverse a composite or apply operations to every node.
- **Builder:** convenient to build complex trees.
- **Chain of Responsibility:** a request can travel up a composite's parent chain.

## Key takeaways

- Composite = **implements AND contains the component interface**.
- Leaves answer directly; composites **ask their children and combine** (recursion).
- Clients treat **one item and a tree** the same way, with no `instanceof`.
- Protect the tree: **no cycles**, controlled depth.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
