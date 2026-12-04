# Lambdas & Functional Interfaces

> **In one sentence:** a **lambda** is a short block of behavior (`x -> x * 2`) that you can pass around like a value; it always implements a **functional interface** (an interface with exactly one abstract method), and when it only calls an existing method you can write it as a **method reference** (`String::length`).

**OCP 1Z0-830 coverage:** lambda syntax, functional interfaces and `@FunctionalInterface`, the `java.util.function` package (including primitive specializations), method references, effectively final variables, composing functions.

## 1. Why lambdas?

![The same comparison written as a 6-line anonymous class, then as the lambda (a, b) -› a.compareTo(b), then as the method reference String::compareTo](evolution.svg)

Many methods need **behavior** as a parameter: *how* to sort, *which* elements to keep, *what* to do with each one. Before Java 8 you had to wrap that behavior in an object (an anonymous class). Lambdas let you pass **just the behavior**.

## 2. Lambda syntax

```java
// (parameters) -> body
() -> "hello"                                  // no parameters
x -> x * 2                                     // one parameter: parentheses optional
(x, y) -> x + y                                // several parameters
(String s) -> s.length()                       // explicit types
(var a, var b) -> a + b                        // var (Java 11), all or nothing
(a, b) -> {                                    // block body: needs return and ;
    int sum = a + b;
    return sum * 2;
}
```

| Rule | ✅ | ❌ |
| --- | --- | --- |
| Parentheses | `x -> …` with one untyped parameter | `String x -> …` (types need parentheses) |
| Mixing styles | `(int a, int b)` or `(var a, var b)` or `(a, b)` | `(var a, b)`, `(int a, b)` |
| Expression body | `x -> x * 2` (implicit return) | `x -> return x * 2;` |
| Block body | `x -> { return x * 2; }` | `x -> { x * 2 }` (no statement) |
| Parameter names | New names | Reusing a local variable's name in the same scope |

## 3. Functional interfaces

A lambda has no type of its own: it takes the type of the **functional interface** it's assigned to. Follow the compiler step by step:

```widget
{ "type": "flow", "src": "lambda-flow.json" }
```

![Supplier gives a value, Consumer uses a value, Function transforms T into R, Predicate answers yes or no; each with its method and an example](functional-interfaces.svg)

| Interface | Method | Shape | Example |
| --- | --- | --- | --- |
| `Supplier<T>` | `T get()` | `() → T` | `() -> LocalDate.now()` |
| `Consumer<T>` | `void accept(T)` | `T → void` | `s -> System.out.println(s)` |
| `BiConsumer<T, U>` | `void accept(T, U)` | `(T, U) → void` | `(k, v) -> map.put(k, v)` |
| `Function<T, R>` | `R apply(T)` | `T → R` | `s -> s.length()` |
| `BiFunction<T, U, R>` | `R apply(T, U)` | `(T, U) → R` | `(a, b) -> a + b` |
| `UnaryOperator<T>` | `T apply(T)` | `T → T` | `s -> s.toUpperCase()` |
| `BinaryOperator<T>` | `T apply(T, T)` | `(T, T) → T` | `Integer::sum` |
| `Predicate<T>` | `boolean test(T)` | `T → boolean` | `s -> s.isBlank()` |
| `BiPredicate<T, U>` | `boolean test(T, U)` | `(T, U) → boolean` | `String::startsWith` |

**Primitive versions** avoid boxing: `IntPredicate`, `IntFunction<R>`, `ToIntFunction<T>`, `IntUnaryOperator`, `IntSupplier` (`getAsInt()`), `BooleanSupplier` (`getAsBoolean()`)… and the same for `long` and `double`.

**Your own:**

```java
@FunctionalInterface                        // the compiler checks: exactly one abstract method
interface PriceRule {
    BigDecimal apply(BigDecimal price);
}
PriceRule blackFriday = p -> p.multiply(new BigDecimal("0.7"));
```

## 4. Composing functions

```java
Predicate<String> notBlank = s -> !s.isBlank();
Predicate<String> shortWord = s -> s.length() < 5;
notBlank.and(shortWord).test("java");        // true
notBlank.or(shortWord).negate();              // not (a or b)
Predicate.not(String::isBlank);               // Java 11

Function<Integer, Integer> plusOne = x -> x + 1;
Function<Integer, Integer> times2 = x -> x * 2;
plusOne.andThen(times2).apply(5);             // (5 + 1) * 2 = 12
plusOne.compose(times2).apply(5);             // (5 * 2) + 1 = 11
Function.identity();                          // x -> x

Consumer<String> log = s -> System.out.println("log " + s);
log.andThen(s -> System.out.println("audit " + s)).accept("paid");
```

## 5. Method references

![Static method Integer::parseInt, method of a specific object System.out::println, method of any object String::toUpperCase, and constructor ArrayList::new, each next to its equivalent lambda](method-refs.svg)

```java
Function<String, Integer> parse = Integer::parseInt;          // static
Consumer<String> print = System.out::println;                 // specific object (bound)
Function<String, String> upper = String::toUpperCase;         // any object (unbound)
BiPredicate<String, String> starts = String::startsWith;      // unbound with 2 params: (s, p) -> s.startsWith(p)
Supplier<List<String>> newList = ArrayList::new;              // constructor
Function<Integer, int[]> newArray = int[]::new;               // array constructor
```

## 6. Variables inside lambdas

```java
int minLength = 3;                                   // effectively final: never reassigned
Predicate<String> longEnough = s -> s.length() >= minLength;   // ✅

int counter = 0;
names.forEach(n -> counter++);                       // ❌ counter is modified
```

- Local variables used in a lambda must be **final or effectively final** (not reassigned anywhere, before or after).
- **Fields** (instance or static) can be read and modified.
- Lambda parameters can't **redeclare** a local variable that's already in scope: `String s = ""; Predicate<String> p = s -> true;` ❌

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| `x -> { x * 2 }` | A block needs a statement: `{ return x * 2; }` |
| `x -> return x;` | `return` needs braces |
| `(var a, b) -> …` | Can't mix `var` with untyped or typed parameters |
| `String s -> …` | Typed parameters need parentheses |
| Captured local variable modified | Not effectively final → compile error |
| Lambda parameter with the same name as a local | Compile error |
| `var f = () -> 1;` | No target type → compile error |
| Interface with 2 abstract methods | Not functional: can't be a lambda target |
| `Supplier.get()` vs `IntSupplier.getAsInt()` vs `BooleanSupplier.getAsBoolean()` | Different method names |
| `andThen` vs `compose` | `andThen` = this first; `compose` = the argument first |
| `String::startsWith` | Unbound reference with two parameters: `BiPredicate` |

## Key takeaways

- A **lambda** = parameters `->` body; expression bodies return implicitly, block bodies need `return`.
- It always implements a **functional interface** (one abstract method), inferred from the **target type**.
- Know the big four: **Supplier, Consumer, Function, Predicate** (+ Bi…, Unary/BinaryOperator, primitive versions).
- **Method references** (`Type::method`, `obj::method`, `Type::new`) replace lambdas that only call a method.
- Captured local variables must be **effectively final**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
