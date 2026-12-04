# Variables & Data Types

> **In one sentence:** a **variable** is a named box with a **type**; Java has **8 primitive types** that store the value directly, and **reference types** that store an arrow to an object. The type decides what the box can hold, how big it is, and which operations are allowed.

**OCP 1Z0-830 coverage:** primitives and wrappers, literals, `var`, scope and initialization, operators and precedence, numeric promotion and casting.

## 1. What is a variable?

Think of a variable as a **labeled box**:

```java
int age = 30;
//  │    │    └── the value you put inside
//  │    └─────── the name (label on the box)
//  └──────────── the type (what kind of box)
```

| Step | Code | Meaning |
| --- | --- | --- |
| **Declare** | `int age;` | Create the box (type + name) |
| **Initialize** | `age = 30;` | Put the first value in |
| **Both at once** | `int age = 30;` | The most common way |
| **Reassign** | `age = 31;` | Replace the value |
| **Constant** | `final int MAX = 100;` | Can't be reassigned after the first value |

Java is **statically typed**: the type is fixed when you declare the variable. `age = "thirty";` is a **compile error**, not a runtime surprise.

## 2. The 8 primitive types

![The eight primitive types: byte, short, int, long, float, double, char and boolean, with their size, default value and range](primitives.svg)

| Type | Use it for | Literal example |
| --- | --- | --- |
| `int` | **Default** for whole numbers | `42`, `-7`, `1_000_000` |
| `long` | Very big whole numbers (ids, timestamps) | `3_000_000_000L` ← the `L` is required |
| `double` | **Default** for decimals | `3.14`, `1e3` (= 1000.0) |
| `float` | Decimals when memory matters (rare) | `3.14f` ← the `f` is required |
| `boolean` | Yes / no | `true`, `false` (never `0`/`1`) |
| `char` | One character (Unicode) | `'A'`, `'\n'`, `'A'` |
| `byte`, `short` | Small whole numbers, binary data | `(byte) 10` |

**Number literals in other bases and with underscores:**

```java
int million = 1_000_000;      // underscores for readability ✅
int hex     = 0xFF;           // 255  (hexadecimal)
int octal   = 017;            // 15   (octal: leading zero!)
int binary  = 0b1010;         // 10   (binary)

int bad1 = _1000;             // ❌ that's an identifier, not a number
int bad2 = 1000_;             // ❌ can't end with _
double bad3 = 1_.5;           // ❌ not next to the decimal point
```

> ⚠ **Never use `double` or `float` for money:** `0.1 + 0.2` is `0.30000000000000004`. Use `BigDecimal`.

## 3. Primitives vs. references: where do they live?

![The stack holds primitive values and arrows; the heap holds the String, the int array and the Person object; p1 and p2 point to the same Person](memory.svg)

- A **primitive** variable holds the **value itself**: `int a = 5; int b = a;` copies the 5. Changing `b` doesn't change `a`.
- A **reference** variable (anything that isn't one of the 8 primitives: `String`, arrays, your classes…) holds an **arrow** to an object. `Person p2 = p1;` copies the arrow: **one object, two names**. Changing `p2.age` changes what `p1` sees.
- A reference can be `null` (pointing nowhere). Calling a method on it throws `NullPointerException`. A primitive can **never** be `null`.

## 4. Wrapper classes and autoboxing

Each primitive has a **wrapper class** so it can be used where an object is needed (collections, generics, `null`):

| Primitive | Wrapper | | Primitive | Wrapper |
| --- | --- | --- | --- | --- |
| `int` | `Integer` | | `char` | `Character` |
| `long` | `Long` | | `boolean` | `Boolean` |
| `double` | `Double` | | `byte`, `short`, `float` | `Byte`, `Short`, `Float` |

```java
Integer boxed = 42;               // autoboxing: int → Integer
int unboxed = boxed;              // unboxing:  Integer → int
List<Integer> list = List.of(1, 2, 3);   // List<int> does NOT exist

Integer nothing = null;
int boom = nothing;               // 💥 NullPointerException when unboxing

int n = Integer.parseInt("123");  // String → int
Integer v = Integer.valueOf("123");   // String → Integer
```

> 🎯 **Compare wrappers with `equals()`**, never with `==`. `==` compares arrows, and `Integer` only caches **-128 to 127**.

## 5. `var`: local type inference

```java
var name = "Ana";                         // String
var total = 0L;                           // long
var orders = new ArrayList<Order>();      // ArrayList<Order>

for (var order : orders) { … }            // ✅ also in loops
```

| ✅ Allowed | ❌ Not allowed |
| --- | --- |
| Local variables **with** an initializer | `var x;` (no initializer) |
| `for` and enhanced `for` loops | `var y = null;` (no type to infer) |
| try-with-resources | Fields, method parameters, return types |
| Lambda parameters `(var a, var b) -> …` | `var a = 1, b = 2;` (multiple declarations) |
| | `var arr = {1, 2};` (array initializer without `new int[]`) |

`var` is **not a keyword**, it's a *reserved type name*: `int var = 5;` compiles (but please don't). The type is still **static**: `var x = 5; x = "hi";` doesn't compile.

## 6. Scope and default values

```java
public class Counter {
    static int instances;        // static field  → default 0
    String label;                // instance field → default null
    boolean active;              // instance field → default false

    void count() {
        int local;               // local variable → NO default
        // System.out.println(local);   ❌ compile error: might not have been initialized
        if (active) {
            int inside = 1;      // lives only inside these braces
        }
        // inside = 2;           ❌ out of scope
    }
}
```

| Kind of variable | Default value | Lives until |
| --- | --- | --- |
| **Local** (inside a method or block) | ❌ none: must be assigned before use | The end of its block `}` |
| **Instance field** | `0`, `0.0`, `false`, `'\u0000'`, `null` | The object is garbage collected |
| **Static field** | Same as instance fields | The program ends (class unloaded) |

## 7. Operators

| Group (highest priority first) | Operators |
| --- | --- |
| Post-increment / decrement | `x++`, `x--` |
| Pre-increment, unary | `++x`, `--x`, `+x`, `-x`, `!b` |
| Cast | `(int) x` |
| Multiplicative | `*`, `/`, `%` |
| Additive | `+`, `-` |
| Relational | `<`, `>`, `<=`, `>=`, `instanceof` |
| Equality | `==`, `!=` |
| Logical | `&`, `^`, `\|`, then short-circuit `&&`, `\|\|` |
| Ternary | `cond ? a : b` |
| Assignment | `=`, `+=`, `-=`, `*=`, `/=`, `%=` |

**Integer division and remainder:**

```java
7 / 2      // 3     (int / int = int: the decimals are DROPPED, not rounded)
7 % 2      // 1     (remainder: great to test even/odd)
-7 / 2     // -3    (truncates toward zero)
7.0 / 2    // 3.5   (one double makes it a double operation)
```

**`x++` vs `++x`** (an exam favorite):

```widget
{ "type": "flow", "src": "increment-flow.json" }
```

**Short-circuit:** with `&&` and `||` the right side may **not run**:

```java
int count = 0;
boolean ok = (count > 0) && (++count > 0);   // right side skipped: count stays 0
boolean ok2 = (count > 0) & (++count > 0);   // & always evaluates both: count = 1
```

## 8. Conversions: widening, narrowing and promotion

![Widening goes automatically from byte to short, int, long, float and double, and from char to int; narrowing needs a cast: (int) 9.99 is 9 and (byte) 200 is -56](conversions.svg)

**Numeric promotion rules** (memorize these four):

1. If one operand is `double` → everything becomes `double`. Otherwise `float` → `float`. Otherwise `long` → `long`.
2. `byte`, `short` and `char` are **always promoted to `int`** in arithmetic, even `byte + byte`.
3. The result has the type of the promoted operands.
4. Compound assignment (`+=`, `-=`…) includes a **hidden cast** to the variable's type.

```java
byte a = 10, b = 20;
byte c = a + b;          // ❌ a + b is an int
byte d = (byte) (a + b); // ✅ explicit cast
a += b;                  // ✅ compound assignment casts for you

int i = 'A' + 1;         // 66: char promoted to int
char next = (char) i;    // 'B'
```

## 🎯 OCP exam traps

| Trap | ❌ / surprising | ✅ / correct |
| --- | --- | --- |
| Decimal literal in a float | `float f = 2.5;` | `float f = 2.5f;` |
| Big literal in a long | `long l = 3000000000;` | `long l = 3_000_000_000L;` |
| Integer division | `double r = 5 / 2;` → `2.0` | `5.0 / 2` → `2.5` |
| byte arithmetic | `byte c = a + b;` | `byte c = (byte) (a + b);` or `a += b` |
| Uninitialized local | `int x; print(x);` | Initialize it first |
| `var` without a value | `var x;` / `var y = null;` | `var x = 0;` |
| Wrapper comparison | `Integer a=1000, b=1000; a == b` → `false` | `a.equals(b)` |
| Unboxing `null` | `int n = (Integer) null;` → NPE | Check for `null` first |
| Overflow | `Integer.MAX_VALUE + 1` → negative, no exception | `long` or `Math.addExact` |
| Octal literal | `int x = 010;` → `8`! | Don't pad numbers with zeros |
| Assignment vs comparison | `if (x = 5)` doesn't compile for `int` | `if (x == 5)` |

## Key takeaways

- **8 primitives**: `byte`, `short`, `int`, `long`, `float`, `double`, `char`, `boolean`. Defaults: `int` and `double`.
- Primitives store **values**; references store **arrows** to objects in the heap.
- Use **wrappers** for collections and `null`; compare them with **`equals()`**.
- `var` = local variables **with** an initializer only; the type is still static.
- **Locals have no default value**; fields do.
- `byte`/`short`/`char` arithmetic gives **`int`**; narrowing needs a **cast** and can lose data.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
