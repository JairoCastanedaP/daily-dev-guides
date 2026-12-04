# Records, Enums & Sealed Classes

> **In one sentence:** **records** are one-line immutable data classes, **enums** are a fixed list of named objects, and **sealed** types close a hierarchy to a known list of subtypes; together with pattern matching they let the **compiler check** that you handled every case.

**OCP 1Z0-830 coverage:** declaring records (components, accessors, canonical and compact constructors, restrictions), enums (constants, fields, constructors, methods, `values`/`valueOf`/`ordinal`, enums in `switch`), sealed classes and interfaces (`permits`, `final`/`sealed`/`non-sealed`), exhaustive `switch`.

## 1. Records: data without boilerplate

![The line record Point(int x, int y) { } expands into private final fields, a canonical constructor, accessors x() and y(), and equals, hashCode and toString](record.svg)

```java
public record Point(int x, int y) { }

var p = new Point(1, 2);
p.x();                          // 1   ← accessor: no "get"
p.toString();                   // "Point[x=1, y=2]"
p.equals(new Point(1, 2));      // true  ← compared by VALUE
// p.x = 5;                     ❌ fields are private final
```

**You can add:** methods, static fields and methods, more constructors (that call the canonical one with `this(...)`), implemented interfaces, and a **compact constructor** for validation:

```java
public record Money(BigDecimal amount, String currency) {

    public Money {                                   // compact constructor: no parameter list
        if (amount.signum() < 0) throw new IllegalArgumentException("negative amount");
        currency = currency.toUpperCase();           // reassign the PARAMETER, not this.currency
    }                                                // fields are assigned automatically here

    public Money(BigDecimal amount) { this(amount, "USD"); }      // extra constructor
    public Money plus(Money other) { return new Money(amount.add(other.amount), currency); }
    public static Money zero() { return new Money(BigDecimal.ZERO); }
}
```

```widget
{ "type": "flow", "src": "compact-flow.json" }
```

| ✅ A record can | ❌ A record can't |
| --- | --- |
| Implement interfaces | Extend a class (it already extends `java.lang.Record`) |
| Have static fields and methods | Declare extra **instance** fields |
| Override accessors, `equals`, `toString` | Be extended (it's implicitly `final`) |
| Be generic: `record Pair<A, B>(A first, B second)` | Have setters that change components |
| Be nested (implicitly `static`) or local | Be `abstract` |

> ⚠ Records are **shallowly** immutable: `record Team(List<String> members)` still lets someone call `team.members().add(...)`. Copy defensively: `members = List.copyOf(members);` in the compact constructor.

## 2. Enums: a closed list of objects

![enum Size with SMALL(250), MEDIUM(350) and LARGE(500): three objects created once, each with its own ml field and ordinal; values(), valueOf("LARGE") and valueOf("Large") throwing IllegalArgumentException](enum.svg)

```java
public enum Size {
    SMALL(250), MEDIUM(350), LARGE(500);       // the constants come FIRST, then ;

    private final int ml;
    Size(int ml) { this.ml = ml; }             // implicitly private

    public int ml() { return ml; }
}

Size s = Size.MEDIUM;
s.name();               // "MEDIUM"
s.ordinal();            // 1   (position, starting at 0)
Size.values();          // [SMALL, MEDIUM, LARGE]
Size.valueOf("LARGE");  // LARGE  (exact, case-sensitive: "large" → IllegalArgumentException)
s == Size.MEDIUM;       // ✅ compare enums with == (each constant is a single object)
```

**Enums with behavior per constant:**

```java
public enum Operation {
    PLUS  { public int apply(int a, int b) { return a + b; } },
    TIMES { public int apply(int a, int b) { return a * b; } };

    public abstract int apply(int a, int b);   // every constant must implement it
}
```

**Enums in switch** (no need to write `Size.`):

```java
int price = switch (size) {
    case SMALL -> 2;
    case MEDIUM -> 3;
    case LARGE -> 4;                           // all constants covered: exhaustive, no default needed
};
```

## 3. Sealed classes and interfaces (Java 17)

![sealed interface Shape permits Circle (final), Square (record) and Polygon (non-sealed); Triangle tries to implement it and is rejected](sealed.svg)

```java
public sealed interface Shape permits Circle, Square, Polygon { }

public final class Circle implements Shape { … }         // final: the family ends here
public record Square(double side) implements Shape { }    // records are implicitly final
public non-sealed class Polygon implements Shape { … }    // non-sealed: anyone can extend Polygon
// public class Triangle implements Shape { }             ❌ not in the permits list
```

| Each permitted subtype must be… | Meaning |
| --- | --- |
| `final` | No more subclasses |
| `sealed … permits …` | Another closed list |
| `non-sealed` | Open again from here |

**Rules:** permitted subtypes must be in the **same module** (or the same **package** if there are no modules), and must directly extend/implement the sealed type. If they're in the **same file**, `permits` can be omitted.

## 4. The power trio: sealed + records + pattern matching

Press **Play**:

```widget
{ "type": "uml", "src": "sealed-uml.json" }
```

```java
static double area(Shape s) {
    return switch (s) {
        case Circle c -> Math.PI * c.radius() * c.radius();
        case Square(double side) -> side * side;            // record pattern
        case Polygon p -> p.computeArea();
    };                                                       // no default: the compiler knows the full list
}
```

## 5. Which one should I use?

| You need… | Use |
| --- | --- |
| A data carrier (DTO, value object, event) | **record** |
| A fixed set of values known at compile time (status, size, day) | **enum** |
| A fixed set of **types** with different data (shapes, payment methods, events) | **sealed interface + records** |
| An object with changing state and behavior | A normal **class** |

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| Record accessor | `p.x()`, not `p.getX()` |
| Extra instance field in a record | Doesn't compile (static fields are fine) |
| `this.x = …` in a compact constructor | Doesn't compile: reassign the parameter instead |
| Record extending a class | Doesn't compile (it can implement interfaces) |
| Enum constants position | Must come **first** in the enum body |
| `new` on an enum / public enum constructor | Doesn't compile |
| `ordinal()` | Starts at **0** |
| `valueOf("small")` | Case-sensitive: `IllegalArgumentException` |
| `case Size.SMALL` vs `case SMALL` | Both compile since Java 21; the short form is the classic one |
| Permitted subtype without `final`/`sealed`/`non-sealed` | Compile error (records and enums are implicitly final) |
| Class not in `permits` | Compile error |
| Switch over a sealed type | Exhaustive without `default` only if every permitted type is covered |

## Key takeaways

- **Record** = immutable data in one line: final fields, canonical constructor, accessors, `equals`/`hashCode`/`toString`.
- Validate in the **compact constructor**; copy mutable components defensively.
- **Enum** = a closed set of singleton objects; can have fields, constructors and methods; compare with `==`.
- **Sealed** = a hierarchy with a guest list; subtypes are `final`, `sealed` or `non-sealed`.
- Sealed + records + switch patterns = **exhaustive** code that the compiler keeps correct.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
