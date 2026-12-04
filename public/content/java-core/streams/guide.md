# Streams & Optional

> **In one sentence:** a **stream** is a pipeline that takes elements from a **source**, passes them through **intermediate operations** (`filter`, `map`, `sorted`…) and produces a result with **one terminal operation** (`toList`, `collect`, `count`…); it's **lazy**, single-use, and never changes the source. **Optional** is a box that may be empty, used to return "maybe no result" safely.

**OCP 1Z0-830 coverage:** creating streams, intermediate and terminal operations, laziness and short-circuiting, primitive streams, `reduce`, `Collectors` (`toList`, `toMap`, `groupingBy`, `partitioningBy`, `joining`…), `Optional` and its primitive versions, parallel streams.

## 1. The idea

```java
// Imperative: HOW to do it, step by step
List<String> result = new ArrayList<>();
for (Order o : orders) {
    if (o.isPaid()) result.add(o.customer().toUpperCase());
}
Collections.sort(result);

// Declarative: WHAT you want
List<String> result = orders.stream()
        .filter(Order::isPaid)
        .map(o -> o.customer().toUpperCase())
        .sorted()
        .toList();
```

![The numbers 1 to 6 go through filter (only 2, 4 and 6 pass), map multiplies them by 10, sorted reverses them, and toList collects 60, 40 and 20](pipeline.svg)

## 2. Creating streams

```java
list.stream();                          // from any Collection
Stream.of("a", "b", "c");               // from values
Arrays.stream(array);                   // from an array
IntStream.range(0, 5);                  // 0,1,2,3,4      (end excluded)
IntStream.rangeClosed(1, 5);            // 1,2,3,4,5      (end included)
Stream.iterate(1, n -> n * 2).limit(5); // 1,2,4,8,16     (infinite without limit!)
Stream.iterate(1, n -> n < 100, n -> n * 2);   // with a condition (Java 9)
Stream.generate(Math::random).limit(3); // infinite supplier
Files.lines(path);                      // lines of a file (close it: try-with-resources)
```

## 3. Intermediate operations (return a new stream)

| Operation | Does | Example |
| --- | --- | --- |
| `filter(Predicate)` | Keeps matching elements | `filter(o -> o.total() > 100)` |
| `map(Function)` | Transforms each element | `map(Order::customer)` |
| `flatMap(Function)` | One element → many, flattened | `flatMap(o -> o.lines().stream())` |
| `distinct()` | Removes duplicates (`equals`) | |
| `sorted()` / `sorted(Comparator)` | Orders | `sorted(Comparator.comparing(Order::date))` |
| `limit(n)` / `skip(n)` | First n / skip n | Paging |
| `takeWhile` / `dropWhile` | While a condition holds (Java 9) | On ordered data |
| `peek(Consumer)` | Looks at each element (debugging) | `peek(System.out::println)` |
| `mapToInt` / `mapToObj` / `boxed()` | Switch between object and primitive streams | `mapToInt(String::length)` |

## 4. Terminal operations (produce the result)

| Operation | Returns | Note |
| --- | --- | --- |
| `toList()` | `List<T>` (unmodifiable) | Java 16 |
| `collect(Collector)` | Anything | See section 6 |
| `forEach(Consumer)` | `void` | |
| `count()` | `long` | |
| `min(Comparator)` / `max(Comparator)` | `Optional<T>` | |
| `findFirst()` / `findAny()` | `Optional<T>` | Short-circuit |
| `anyMatch` / `allMatch` / `noneMatch` | `boolean` | Short-circuit; on an empty stream: `false` / `true` / `true` |
| `reduce(identity, op)` | `T` | `reduce(0, Integer::sum)` |
| `reduce(op)` | `Optional<T>` | No identity: the stream might be empty |

## 5. Lazy, one element at a time

```widget
{ "type": "flow", "src": "lazy-flow.json" }
```

- **Nothing runs** until a terminal operation is called.
- Elements flow **one at a time** through the whole pipeline.
- **Short-circuit** operations (`findFirst`, `anyMatch`, `limit`…) stop early, which also makes infinite streams usable.
- A stream can be consumed **only once**: a second terminal operation throws `IllegalStateException`.

## 6. Collectors

```java
import static java.util.stream.Collectors.*;

names.stream().collect(joining(", ", "[", "]"));          // "[Ana, Bob]"
orders.stream().collect(toSet());
orders.stream().collect(toMap(Order::id, Order::total));   // duplicate key → IllegalStateException
orders.stream().collect(toMap(Order::customer, Order::total, BigDecimal::add));   // merge duplicates
orders.stream().collect(groupingBy(Order::status));                          // Map<Status, List<Order>>
orders.stream().collect(groupingBy(Order::status, counting()));             // Map<Status, Long>
orders.stream().collect(groupingBy(Order::country, mapping(Order::customer, toSet())));
orders.stream().collect(partitioningBy(o -> o.total() > 100));              // Map<Boolean, List<Order>>
orders.stream().collect(averagingDouble(Order::total));
```

![Seven orders are grouped by status into PAID (o1, o4, o6, o7), PENDING (o2, o5) and CANCELLED (o3), with counts 4, 2 and 1](grouping.svg)

## 7. Primitive streams

```java
IntStream.of(3, 5, 7).sum();                       // 15 (int)
IntStream.of(3, 5, 7).average();                   // OptionalDouble[5.0]
IntStream.of(3, 5, 7).max();                       // OptionalInt[7]
IntStream.of(3, 5, 7).summaryStatistics();         // count, sum, min, average, max
orders.stream().mapToDouble(Order::total).sum();
IntStream.range(0, 3).boxed().toList();            // List<Integer>
```

`IntStream`, `LongStream` and `DoubleStream` avoid boxing and add `sum`, `average`, `range`. Their optionals are `OptionalInt`, `OptionalLong`, `OptionalDouble` (`getAsInt()`…).

## 8. Optional

![An Optional with "Ana" goes through map to "ANA" and orElse returns "ANA"; an empty Optional skips map and orElse returns "guest"; get() throws on empty, orElseThrow() gives a clear exception, orElseGet computes the default only when empty](optional.svg)

```java
Optional<User> user = repo.findById(42);

user.isPresent(); user.isEmpty();
user.ifPresent(u -> send(u));
user.ifPresentOrElse(u -> send(u), () -> log.warn("missing"));
user.map(User::email).orElse("no-email");
user.filter(User::isActive).orElseThrow(() -> new UserNotFoundException(42));
user.flatMap(User::manager);           // when the function already returns an Optional

Optional.of(value);                    // value must NOT be null (NPE)
Optional.ofNullable(value);            // empty if null
Optional.empty();
```

| ✅ Use Optional for | ❌ Don't use it for |
| --- | --- |
| Return types that may have no result (`findById`) | Fields, method parameters, collections (`Optional<List>`) |
| Chaining `map`/`filter`/`orElse` | Replacing every `null` check |

## 9. Parallel streams (briefly)

`list.parallelStream()` or `.parallel()` splits the work across threads. Only worth it for **large, CPU-heavy, independent** work; the order of `forEach` is not guaranteed (use `forEachOrdered`), and shared mutable state causes bugs.

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| No terminal operation | Nothing runs (not even `peek`) |
| Reusing a stream | `IllegalStateException` |
| `toList()` result | Unmodifiable |
| `toMap` with duplicate keys | `IllegalStateException` unless you pass a merge function |
| `reduce` without identity | Returns `Optional` |
| `average()` on `IntStream` | `OptionalDouble`, even for ints |
| `sum()` on `Stream<Integer>` | Doesn't exist: use `mapToInt(…).sum()` |
| `Optional.of(null)` | `NullPointerException` |
| `optional.get()` on empty | `NoSuchElementException` |
| `orElse(expensive())` | Always evaluated; use `orElseGet` |
| `allMatch` on an empty stream | `true` |
| `Stream.iterate(…)` without `limit` + `count()` | Never ends |
| `sorted()` on non-Comparable objects | `ClassCastException` at runtime |
| `IntStream.range(1, 5)` | 1 to 4 (`rangeClosed` includes 5) |

## Key takeaways

- **Source → intermediate operations → one terminal operation**; the source never changes.
- Streams are **lazy**, process elements **one by one**, and can **short-circuit**.
- A stream is **single-use**.
- **Collectors** shape the result: `toList`, `toMap`, `groupingBy`, `partitioningBy`, `joining`, `counting`…
- **Primitive streams** for numbers: `sum`, `average` (`OptionalDouble`), `range`.
- **Optional** for "maybe no result": prefer `map`, `orElse`/`orElseGet`, `orElseThrow` over `get()`.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
