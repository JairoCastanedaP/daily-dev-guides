# Generics

> **In one sentence:** generics let you write a class or method **once** with a **type parameter** (`<T>`) and use it with many types, while the **compiler** checks that you never mix them up; at runtime the type information is **erased**.

**OCP 1Z0-830 coverage:** generic classes, interfaces and methods; the diamond operator; bounded type parameters; wildcards (`?`, `? extends`, `? super`); type erasure and its limitations; raw types.

## 1. Why generics?

![Left: a raw List accepts "Ana" and 42, and the cast fails at runtime with ClassCastException. Right: a List‹String› rejects 42 at compile time and needs no cast](why-generics.svg)

Generics give you three things: **type safety** (errors at compile time), **no casts**, and **reusable code** (one `List`, one `Optional`, one `Repository` for every type).

## 2. Reading the syntax

![public class Box‹T› declares a type parameter; Box‹String› passes a type argument and ‹› infers it; static ‹T extends Comparable‹T›› T max(List‹T›) is a generic method with a bound](syntax.svg)

```java
public class Box<T> {                 // T is a TYPE PARAMETER: a placeholder
    private T content;
    public void put(T item) { content = item; }
    public T get() { return content; }
}

Box<String> words = new Box<>();      // String is the TYPE ARGUMENT; <> = diamond (inferred)
words.put("hello");
String w = words.get();               // no cast
// words.put(42);                     ❌ compile error

public record Pair<K, V>(K key, V value) { }       // several type parameters
var entry = new Pair<>("age", 30);                  // Pair<String, Integer>
```

**Generic methods** declare their own type parameter **before the return type**:

```java
public static <T> T firstOrDefault(List<T> list, T fallback) {
    return list.isEmpty() ? fallback : list.get(0);
}

String s = firstOrDefault(names, "none");      // T inferred as String
Integer n = Util.<Integer>firstOrDefault(nums, 0);   // explicit (rarely needed)
```

| Letter | Convention |
| --- | --- |
| `T`, `U` | Type |
| `E` | Element (collections) |
| `K`, `V` | Key, value (maps) |
| `R` | Result (functions) |

## 3. Bounded type parameters

```java
// T must be a Number (or a subclass): so we can call doubleValue()
public static <T extends Number> double sum(List<T> values) {
    double total = 0;
    for (T v : values) total += v.doubleValue();
    return total;
}

// T must be comparable with itself: so we can call compareTo()
public static <T extends Comparable<T>> T max(List<T> list) { … }

// Several bounds: one class (first) + interfaces, joined with &
public static <T extends Number & Comparable<T>> T clamp(T value, T min, T max) { … }
```

> In a bound, `extends` means "is a subtype of", for **classes and interfaces** alike. There is no `implements` in a bound.

## 4. Generics are invariant

```java
List<Integer> ints = new ArrayList<>();
List<Number> nums = ints;          // ❌ doesn't compile
nums.add(3.14);                    // …because otherwise this would put a Double in a list of Integers
```

`Integer` **is a** `Number`, but `List<Integer>` **is not a** `List<Number>`. Wildcards solve this.

## 5. Wildcards

![A type tree: Object, Number, Integer and Double. List‹? extends Number› accepts Number, Integer and Double lists and lets you read; List‹? super Integer› accepts Integer, Number and Object lists and lets you add Integers. PECS: Producer Extends, Consumer Super](wildcards.svg)

| Wildcard | Accepts | Read | Add | Use when the list… |
| --- | --- | --- | --- | --- |
| `List<?>` | Any list | as `Object` | ❌ (only `null`) | Only needs size, printing… |
| `List<? extends Number>` | `List<Number>`, `List<Integer>`, `List<Double>` | as `Number` ✅ | ❌ | **Produces** values you read |
| `List<? super Integer>` | `List<Integer>`, `List<Number>`, `List<Object>` | as `Object` only | `Integer` ✅ | **Consumes** values you add |

```java
static double total(List<? extends Number> values) { … }          // producer: reads
static void fillWithZeros(List<? super Integer> target, int n) {  // consumer: adds
    for (int i = 0; i < n; i++) target.add(0);
}
// Collections.copy(List<? super T> dest, List<? extends T> src)  ← PECS in the JDK
```

## 6. Type erasure

```widget
{ "type": "flow", "src": "erasure-flow.json" }
```

| ❌ Not possible (because T is erased) | ✅ Alternative |
| --- | --- |
| `new T()` | Pass a `Supplier<T>` or `Class<T>` |
| `new T[10]`, `new List<String>[10]` | Use a `List<T>` |
| `obj instanceof List<String>` | `obj instanceof List<?>` |
| `static T field;` | Type parameters belong to instances |
| `List<int>` | `List<Integer>` |
| Overloading `m(List<String>)` and `m(List<Integer>)` | Different method names |

## 7. Raw types: don't

```java
List raw = new ArrayList();          // ⚠ raw type: compiler warning "unchecked"
raw.add("text");
raw.add(42);                         // no error… until someone casts
```

Raw types exist only for compatibility with pre-Java 5 code. Always give the type argument.

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| `List<int>` | Primitives aren't allowed: use wrappers |
| `List<Number> n = new ArrayList<Integer>();` | Doesn't compile (invariance) |
| `List<? extends Number>.add(5)` | Doesn't compile (only `null`) |
| `List<? super Integer>.get(0)` | Returns `Object` |
| Generic method syntax | `<T>` goes **before** the return type |
| `<T implements Comparable>` | Bounds always use `extends` |
| `new T()`, `new T[]`, `instanceof List<String>` | Not allowed (erasure) |
| Overloads that differ only in type arguments | Clash after erasure |
| `var list = new ArrayList<>();` | Infers `ArrayList<Object>` |
| Static method using the class's `T` | Doesn't compile: declare its own `<T>` |
| `List<?>` vs `List<Object>` | `List<?>` accepts any list; `List<Object>` only a `List<Object>` |

## Key takeaways

- Generics = **type safety + no casts + reuse**.
- A **type parameter** (`T`) is declared on the class or **before the return type** of a method.
- Bounds (`<T extends X>`) let you call `X`'s methods on `T`.
- Generics are **invariant**: use `? extends` to **read** (producer) and `? super` to **add** (consumer). **PECS**.
- Generic types are **erased** after compilation: no `new T()`, no `instanceof List<String>`.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
