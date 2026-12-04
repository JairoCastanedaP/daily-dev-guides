# Singleton

> **In one sentence:** make sure a class has **only one instance**, and give the whole application **one place** to get it.

**Category:** creational · **Also known as:** the "one and only"

## The problem

Some objects must be unique. Imagine `SequenceGenerator`, the class that hands out order numbers. If the order service and the invoice service each created their own generator, each one would have its own counter, and two orders could get **the same number**.

Other typical candidates: the application configuration, an in-memory cache, a connection pool, a registry of handlers.

![Four services share the same SequenceGenerator instance; a second instance can't be created](singleton.svg)

## The solution

The class protects itself:

1. A **private constructor**: nobody outside can call `new`.
2. A **private static field** that stores the only instance.
3. A **public static method** (`getInstance()`) that always returns that instance.

Press **Play** to build the diagram step by step:

```widget
{ "type": "uml", "src": "singleton-uml.json" }
```

> **Reading the UML:** `-` means private, `+` means public. The 👤 boxes are clients: the code that uses the pattern.

## Six ways to write it in Java

### 1. Eager initialization

```java
public final class SequenceGenerator {
    private static final SequenceGenerator INSTANCE = new SequenceGenerator();
    private final AtomicLong counter = new AtomicLong();

    private SequenceGenerator() { }

    public static SequenceGenerator getInstance() { return INSTANCE; }

    public long next() { return counter.incrementAndGet(); }
}
```

Simple and thread-safe (the JVM creates it when the class loads). The instance exists even if nobody uses it, which is usually fine.

### 2. Lazy initialization (❌ not thread-safe)

```java
private static SequenceGenerator instance;

public static SequenceGenerator getInstance() {
    if (instance == null) {
        instance = new SequenceGenerator();
    }
    return instance;
}
```

It works in a single-threaded program… and fails in a web server. Watch why:

```widget
{ "type": "flow", "src": "race-flow.json" }
```

### 3. Synchronized method

```java
public static synchronized SequenceGenerator getInstance() { … }
```

Correct, but every call takes a lock, even after the instance exists.

### 4. Double-checked locking

```java
private static volatile SequenceGenerator instance;   // volatile is essential

public static SequenceGenerator getInstance() {
    SequenceGenerator result = instance;
    if (result == null) {                       // 1st check, no lock
        synchronized (SequenceGenerator.class) {
            result = instance;
            if (result == null) {               // 2nd check, with lock
                instance = result = new SequenceGenerator();
            }
        }
    }
    return result;
}
```

Fast after the first call, but easy to get wrong: without `volatile`, another thread could see a **half-constructed** object.

### 5. Initialization-on-demand holder ✅

```java
public final class SequenceGenerator {
    private SequenceGenerator() { }

    private static class Holder {
        static final SequenceGenerator INSTANCE = new SequenceGenerator();
    }

    public static SequenceGenerator getInstance() {
        return Holder.INSTANCE;     // Holder is loaded the first time this line runs
    }
}
```

Lazy **and** thread-safe without locks: the JVM initializes a class only once.

### 6. Enum singleton ✅ (recommended by *Effective Java*)

```java
public enum SequenceGenerator {
    INSTANCE;

    private final AtomicLong counter = new AtomicLong();

    public long next() { return counter.incrementAndGet(); }
}

long number = SequenceGenerator.INSTANCE.next();
```

The shortest version, thread-safe, and protected against reflection and serialization (which can create extra instances in the other versions).

| Version | Lazy | Thread-safe | Safe from reflection/serialization |
| --- | --- | --- | --- |
| Eager | ❌ | ✅ | ❌ |
| Lazy | ✅ | ❌ | ❌ |
| Synchronized | ✅ | ✅ (slower) | ❌ |
| Double-checked locking | ✅ | ✅ (with `volatile`) | ❌ |
| Holder | ✅ | ✅ | ❌ |
| **Enum** | ❌ | ✅ | ✅ |

## Singleton in Spring: let the container do it

In a Spring Boot application you rarely write any of the code above. **Every bean is a singleton by default**: the container creates one instance per application context and injects it wherever it's needed.

```java
@Component
public class SequenceGenerator {             // a normal class: public constructor, no static
    private final AtomicLong counter = new AtomicLong();
    public long next() { return counter.incrementAndGet(); }
}

@Service
public class OrderService {
    private final SequenceGenerator sequence;

    public OrderService(SequenceGenerator sequence) {   // visible dependency
        this.sequence = sequence;
    }
}
```

| | GoF Singleton | Spring singleton bean |
| --- | --- | --- |
| Who guarantees "only one" | The class itself (private constructor) | The container |
| Scope | One per class loader (≈ per JVM) | One per application context |
| How you get it | `SequenceGenerator.getInstance()` (hidden dependency) | Constructor injection (visible dependency) |
| Testing | Hard to replace | Pass a fake in the constructor |

> **Warning:** a singleton bean is shared by **all threads**. Keep it **stateless**: never store request data (current user, current order) in its fields.

## Advantages

- **Guaranteed single instance** for resources that must be unique.
- **Controlled access** through one well-known point.
- **Lazy creation** possible, saving startup time for heavy objects.

## Disadvantages

- **Global state in disguise:** any class can call `getInstance()`, so dependencies are hidden.
- **Hard to test:** you can't easily replace it with a fake, and state leaks between tests.
- **Breaks SRP:** the class does its job **and** manages its own lifecycle.
- **Concurrency traps:** naive lazy versions create two instances under load.

## When to use it

- ✅ A truly unique resource in code **outside** a DI container: a library, a CLI tool, a utility like `Runtime.getRuntime()`.
- ✅ Stateless objects that are expensive to create (e.g. a configured `ObjectMapper`) — in Spring, as a bean.
- ❌ To share data between classes "because it's easy" (that's a global variable).
- ❌ In Spring code: declare a bean instead.

**In the JDK:** `Runtime.getRuntime()`, `Desktop.getDesktop()`, `Collections.emptyList()`.

## Common mistakes

1. Lazy initialization without synchronization in a multi-threaded application.
2. Double-checked locking without `volatile`.
3. Storing per-request data in a singleton bean's fields.
4. Calling `getInstance()` deep inside business code instead of injecting the dependency.
5. Assuming "one per JVM": with several class loaders (or several Spring contexts) you can get more than one.

## Related patterns

- **Factory Method / Abstract Factory:** a concrete factory is often a singleton.
- **Facade:** usually only one facade object is needed.
- **Dependency Injection:** the modern alternative to the classic singleton.

## Key takeaways

- Singleton = **one instance + one access point**.
- Private constructor, static field, static getter… or simply an **enum**.
- Naive lazy initialization is **not thread-safe**; use the holder idiom or an enum.
- In Spring, beans are singletons by default: **inject them, don't call `getInstance()`**.
- Keep singletons **stateless**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
