# Prototype

> **In one sentence:** create new objects by **copying an existing, fully configured object** (the prototype) instead of building them from scratch.

**Category:** creational · **Also known as:** Clone

## The problem

Every month your billing service creates thousands of invoices. Each one starts from a **template**: company header, logo, tax rules by country, default lines (shipping, handling fee), footer and currency. Building that template means **database queries and configuration reads**.

Building it from scratch for every invoice is slow. Sharing **one** template object between invoices is dangerous: the first invoice that adds a line would change it for everybody.

## The solution

Build the template **once**, keep it as a **prototype**, and give each invoice a **copy**. The copy starts with everything configured, and the client only customizes the differences.

![A template is copied by a copy machine; each copy gets a different customer tag](prototype.svg)

## The structure

Press **Play**:

```widget
{ "type": "uml", "src": "prototype-uml.json" }
```

## See it in action

```widget
{ "type": "flow", "src": "prototype-flow.json" }
```

## The one thing you must get right: shallow vs. deep copy

A **shallow copy** creates a new top object, but its fields still point to the **same** nested objects. If a nested object is **mutable** (an `ArrayList`, an array, a mutable entity), changing it through the copy changes the original too:

![Left: shallow copy, both objects share one list and the original changes. Right: deep copy, each object has its own list](shallow-vs-deep.svg)

| Field type | Shallow copy is OK? | Why |
| --- | --- | --- |
| Primitives (`int`, `long`) | ✅ | Copied by value |
| Immutable objects (`String`, `BigDecimal`, records, `List.of(…)`) | ✅ | Nobody can change them |
| Mutable collections and arrays | ❌ copy them | Shared state = side effects |
| Mutable objects (entities, builders) | ❌ copy them | Same reason |

## Example: invoice templates

```java
public interface Prototype<T> {
    T copy();
}

public class InvoiceTemplate implements Prototype<InvoiceTemplate> {

    private final Header header;              // immutable record → can be shared
    private final List<TaxRule> taxRules;     // List.copyOf(...) → immutable, can be shared
    private final List<Line> lines;           // mutable → must be copied

    public InvoiceTemplate(Header header, List<TaxRule> taxRules, List<Line> lines) {
        this.header = header;
        this.taxRules = List.copyOf(taxRules);
        this.lines = new ArrayList<>(lines);
    }

    // copy constructor
    private InvoiceTemplate(InvoiceTemplate original) {
        this.header = original.header;
        this.taxRules = original.taxRules;
        this.lines = new ArrayList<>(original.lines);   // ← the deep part
    }

    @Override
    public InvoiceTemplate copy() {
        return new InvoiceTemplate(this);
    }

    public void addLine(Line line) { lines.add(line); }
}
```

A **registry** keeps the originals and only hands out copies:

```java
@Component
public class TemplateRegistry {
    private final Map<String, InvoiceTemplate> templates = new ConcurrentHashMap<>();

    public void register(String name, InvoiceTemplate template) {
        templates.put(name, template);
    }

    public InvoiceTemplate get(String name) {
        InvoiceTemplate original = templates.get(name);
        if (original == null) throw new IllegalArgumentException("Unknown template: " + name);
        return original.copy();               // never the original
    }
}

// Usage
InvoiceTemplate invoice = registry.get("standard");
invoice.addLine(new Line("Coffee", 2));       // the "standard" template is untouched
```

## Ways to copy in Java

| Technique | Verdict |
| --- | --- |
| `Cloneable` + `Object.clone()` | ⚠️ Avoid (*Effective Java*, item 13): shallow by default, checked exception, doesn't work with `final` fields, no constructor runs |
| **Copy constructor** `new X(original)` | ✅ Clear, type-safe, works with `final` fields |
| **Static copy factory** `X.copyOf(original)` | ✅ Same, with a descriptive name |
| **Records + withers** `price.withAmount(10)` | ✅ For immutable objects: copy with one change |
| **Lombok** `@Builder(toBuilder = true)` → `order.toBuilder().discount("X").build()` | ✅ Copy + modify with a builder |
| Serialization (Jackson, `ObjectOutputStream`) | ⚠️ Deep but slow; only for complex graphs |

```java
public record Price(BigDecimal amount, Currency currency) {
    public Price withAmount(BigDecimal newAmount) {     // a "wither"
        return new Price(newAmount, currency);
    }
}
```

## Prototype vs. Spring's prototype scope

They share a name, but they are **different ideas**:

| | GoF Prototype | Spring `@Scope("prototype")` |
| --- | --- | --- |
| How the new object is made | **Copying** an existing configured instance | Calling the constructor **again** |
| Purpose | Avoid expensive setup; get a pre-configured object | Don't share the bean; give each injection point its own instance |

## Advantages

- **Performance:** expensive setup happens once; copies are cheap.
- **Pre-configured objects:** clients get a ready-made object and change only what's different.
- **Fewer subclasses:** "variants" are just differently configured prototypes in a registry, not new classes.
- **Decoupling:** clients can copy objects without knowing their concrete class (`Prototype<T>`).

## Disadvantages

- **Deep copies are tricky:** nested mutable objects, circular references, objects that hold resources (connections, streams).
- **Easy to introduce subtle bugs** with shallow copies (shared state).
- **Every class in the graph** must know how to copy itself.

## When to use it

- ✅ Creating the object is **expensive** (I/O, parsing, heavy computation) and you need many similar ones.
- ✅ You have a few **preset configurations** (templates, default settings, game levels, test fixtures).
- ✅ Working with **immutable** objects: "modify" means "copy with a change".
- ❌ Objects are cheap to create with a constructor or a builder.

## Common mistakes

1. Shallow-copying a mutable list or array (the classic bug).
2. Handing out the **original** from the registry instead of a copy.
3. Using `clone()` and forgetting that it doesn't call any constructor (validation is skipped).
4. Copying an object that holds a resource (a DB connection, an open file) as if it were plain data.
5. Confusing it with Spring's prototype scope in an interview.

## Related patterns

- **Abstract Factory:** can store prototypes and return copies instead of using `new`.
- **Builder:** `toBuilder()` is a prototype + builder combination.
- **Memento:** also copies state, but to restore it later.

## Key takeaways

- Prototype = **copy a configured object** instead of building a new one.
- Use a **registry** to store originals; always return **copies**.
- Copy **mutable** fields (deep copy); immutable ones can be shared.
- Prefer **copy constructors**, copy factories or withers over `clone()`.
- Spring's prototype **scope** is a different concept.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
