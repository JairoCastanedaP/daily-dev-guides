# Interfaces & Abstract Classes

> **In one sentence:** an **interface** is a **contract** ("what you can do") that a class can implement many times over, while an **abstract class** is an **unfinished parent** ("what you are") that shares state and code with its subclasses; neither can be created with `new`.

**OCP 1Z0-830 coverage:** abstract classes and methods, interfaces (abstract, `default`, `static` and `private` methods, constants), implicit modifiers, multiple inheritance of behavior and its conflicts, functional interfaces.

## 1. Why do we need them?

A `Checkout` needs to charge customers. If it depends on `CardPayment` directly, adding wallets, transfers or crypto means changing `Checkout` every time. If it depends on a **contract**, "anything that can `pay()`", new payment types plug in without touching it.

![Bird extends the abstract class Animal (one parent, is-a) and implements the interfaces Flyable and Singer (many, can-do)](is-a-can-do.svg)

## 2. Abstract classes

```java
public abstract class Shape {                 // can't do new Shape()
    private final String name;                // ✅ state
    protected Shape(String name) {            // ✅ constructor (called by subclasses with super)
        this.name = name;
    }
    public abstract double area();            // no body: subclasses MUST implement it
    public String describe() {                // ✅ concrete, shared method
        return name + " with area " + area();
    }
}

public class Circle extends Shape {
    private final double radius;
    public Circle(double radius) { super("circle"); this.radius = radius; }
    @Override public double area() { return Math.PI * radius * radius; }
}
```

**Rules:**
- A class with **at least one** abstract method **must** be abstract. An abstract class may have **zero** abstract methods.
- An abstract method has **no body** (`;` instead of `{ }`) and can't be `private`, `final` or `static`.
- The **first concrete** subclass must implement **every** inherited abstract method.
- `abstract final class` is a contradiction: doesn't compile.

## 3. Interfaces

![Inside the interface Flyable: a constant (public static final), an abstract method (public abstract), a default method, a static method and a private helper method, each with its implicit modifiers](interface-members.svg)

```java
public interface Flyable {
    int MAX_ALTITUDE = 9000;                    // public static final (a constant)

    void fly();                                 // public abstract

    default void land() { log("landing"); }    // Java 8: has a body
    static Flyable glider() { return () -> System.out.println("gliding"); }   // Java 8
    private void log(String s) { System.out.println(s); }                       // Java 9
}

public class Plane implements Flyable {
    @Override
    public void fly() { … }                     // must be PUBLIC
}

Flyable f = Flyable.glider();                   // static methods: call on the interface
f.fly();
f.land();                                       // inherited default
```

- An interface **can't** have instance fields or constructors.
- An interface can **extend several interfaces**: `interface Amphibious extends Flyable, Swimmer { }`.
- A class can **implement several interfaces**: `class Duck implements Flyable, Swimmer`.

## 4. Putting them together

Press **Play** to see a common design: interface for the contract, abstract class for the shared code:

```widget
{ "type": "uml", "src": "payments-uml.json" }
```

## 5. When two parents have the same default method

```widget
{ "type": "flow", "src": "diamond-flow.json" }
```

```java
public class Duck implements Walker, Swimmer {
    @Override
    public String move() {                                  // required: resolve the conflict
        return Walker.super.move() + " and " + Swimmer.super.move();
    }
}
```

**Resolution rules, in order:**
1. **The class wins:** a method from the class or a superclass beats any interface default.
2. **The more specific interface wins:** if `Swimmer extends Walker`, Swimmer's default beats Walker's.
3. Otherwise: **ambiguous** → you must override.

## 6. Abstract class vs. interface

| | Abstract class | Interface |
| --- | --- | --- |
| Relationship | **is-a** (`Circle` is a `Shape`) | **can-do** (`Plane` can fly) |
| How many per class | **One** (`extends`) | **Many** (`implements`) |
| Instance fields (state) | ✅ | ❌ only `public static final` constants |
| Constructors | ✅ | ❌ |
| Method access | Any (`private`, `protected`…) | `public` (and `private` helpers) |
| Methods with a body | ✅ | `default`, `static`, `private` |
| Best for | Shared state and code in a family | Contracts, plugins, lambdas |

> 💡 Default choice: **interface**. Add an abstract class when several implementations really share state or code.

## 7. Functional interfaces

An interface with **exactly one abstract method** can be implemented with a **lambda**:

```java
@FunctionalInterface                       // optional, but the compiler checks the rule
interface Discount {
    BigDecimal apply(BigDecimal price);    // the single abstract method
    default Discount andThen(Discount next) { return p -> next.apply(apply(p)); }   // doesn't count
}

Discount tenPercent = price -> price.multiply(new BigDecimal("0.9"));
```

Methods inherited from `Object` (`equals`, `toString`) and `default`/`static`/`private` methods **don't count**. (More in *Lambdas & Functional Interfaces*.)

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| `new AbstractType()` | Doesn't compile (an array `new Shape[3]` is fine) |
| Implementing an interface method without `public` | Weaker access → compile error |
| Missing an abstract method in a concrete class | Compile error (or declare the class `abstract`) |
| `abstract` + `final` / `private` / `static` on a method | Compile error |
| Interface fields | Always `public static final`: must be initialized, can't be reassigned |
| Calling an interface `static` method on an object or subclass | Not inherited: use `Interface.method()` |
| `super.method()` for a default | Use `Interface.super.method()` |
| Two unrelated defaults with the same signature | Must override |
| Superclass method vs interface default | The class wins |
| `default` methods in a class | `default` is only for interfaces (in classes it's a switch keyword!) |
| Interface `private` methods | Allowed since Java 9, only usable inside the interface |

## Key takeaways

- **Abstract class**: an unfinished parent with state, constructors and code; **one** per class.
- **Interface**: a contract; a class can implement **many**; methods are `public` unless `private`.
- Interface members get **implicit modifiers**: fields `public static final`, methods `public abstract`.
- `default` methods let interfaces **evolve without breaking** implementations; conflicts must be **overridden**.
- **Class wins** over interface defaults; `Interface.super.method()` calls a specific default.
- One abstract method = **functional interface** = usable with lambdas.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
