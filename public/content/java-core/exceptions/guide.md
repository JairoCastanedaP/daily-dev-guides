# Exceptions

> **In one sentence:** an **exception** is an object that signals that something went wrong; it **travels back** through the callers until a `catch` handles it, **checked** exceptions must be caught or declared, and **`finally`** / **try-with-resources** make sure resources are released no matter what.

**OCP 1Z0-830 coverage:** the `Throwable` hierarchy, checked vs. unchecked, `try`/`catch`/`finally`, multi-catch, try-with-resources and suppressed exceptions, `throw` vs `throws`, custom exceptions, exceptions and overriding.

## 1. What is an exception?

```java
int[] scores = {90, 85};
System.out.println(scores[5]);   // 💥 ArrayIndexOutOfBoundsException: Index 5 out of bounds for length 2
```

When something goes wrong, Java **creates an exception object** (with a message and the **stack trace**) and **throws** it. Normal execution stops, and Java looks for code that can **handle** it.

## 2. The family tree

![Throwable splits into Error (OutOfMemoryError, StackOverflowError) and Exception; Exception has checked subclasses like IOException and SQLException, and RuntimeException with unchecked ones like NullPointerException](hierarchy.svg)

| Type | Examples | Must you handle it? | Typical cause |
| --- | --- | --- | --- |
| **Checked** (`Exception`, not runtime) | `IOException`, `SQLException`, `FileNotFoundException` | ✅ **Yes**: `catch` it or declare `throws` | Something outside your control (files, network) |
| **Unchecked** (`RuntimeException`) | `NullPointerException`, `IllegalArgumentException`, `ArithmeticException`, `ClassCastException`, `IndexOutOfBoundsException`, `NumberFormatException` | ❌ Optional | Usually a **bug** or invalid input |
| **Error** | `OutOfMemoryError`, `StackOverflowError` | ❌ Don't catch | The JVM is in trouble |

## 3. try / catch / finally

```java
try {
    String text = Files.readString(Path.of("orders.csv"));   // may throw IOException
    process(text);
} catch (NoSuchFileException e) {          // most SPECIFIC first
    System.out.println("File not found: " + e.getMessage());
} catch (IOException e) {                  // then the more general one
    System.out.println("Could not read the file");
} finally {
    System.out.println("Always runs");     // cleanup
}
```

![Three lanes: no exception goes try, finally, continues; caught exception goes try, catch, finally, continues; uncaught exception goes try, finally, then propagates](try-paths.svg)

**Rules:**
- A `try` needs at least one `catch` **or** a `finally` (or resources).
- Catch blocks go from **specific to general**; a general one before a specific one = **unreachable code** = compile error.
- You can't catch a **checked** exception the `try` can never throw (`catch (IOException e)` around `int x = 1;` doesn't compile). `Exception` and unchecked ones are always allowed.
- **Multi-catch:** `catch (NumberFormatException | NullPointerException e)`. The types can't be parent/child, and `e` is implicitly `final`.

## 4. How exceptions travel

![validate() throws an IllegalArgumentException; placeOrder() has no try/catch so its frame is removed; main() catches it](propagation.svg)

```java
public static void main(String[] args) {
    try {
        placeOrder(cmd);
    } catch (IllegalArgumentException e) {
        System.out.println("Invalid order: " + e.getMessage());
    }
}
static void placeOrder(Command cmd) { validate(cmd); save(cmd); }   // save() never runs
static void validate(Command cmd) {
    if (cmd.qty() <= 0) throw new IllegalArgumentException("qty must be positive");
}
```

## 5. throw vs. throws

| Keyword | Where | Meaning |
| --- | --- | --- |
| `throw` | Inside a method body | **Throw** one exception object now: `throw new IllegalStateException("closed");` |
| `throws` | In the method signature | **Declare** that the method may throw these (checked) exceptions: `void read() throws IOException` |

```java
// Handle OR declare: the compiler forces one of them for checked exceptions
void loadA() { try { Files.readString(path); } catch (IOException e) { … } }   // handle
void loadB() throws IOException { Files.readString(path); }                    // declare: the caller decides
```

## 6. try-with-resources

```java
try (var reader = Files.newBufferedReader(path);          // AutoCloseable
     var writer = Files.newBufferedWriter(output)) {
    writer.write(reader.readLine());
} catch (IOException e) {
    log.error("Copy failed", e);
}                                                           // both closed automatically, even on error
```

```widget
{ "type": "flow", "src": "twr-flow.json" }
```

- Resources are closed in **reverse** order, **before** `catch` and `finally`.
- If `close()` throws while another exception is already flying, the second one is **suppressed**: `e.getSuppressed()`.
- Resources must implement **`AutoCloseable`**. Since Java 9 you can use an effectively final variable: `try (conn) { … }`.
- Resource variables are implicitly **final** and only visible inside the `try` block.

## 7. Custom exceptions

```java
public class OrderNotFoundException extends RuntimeException {
    public OrderNotFoundException(long id) {
        super("Order " + id + " not found");
    }
    public OrderNotFoundException(long id, Throwable cause) {
        super("Order " + id + " not found", cause);      // keep the original cause!
    }
}
```

| Extend | When |
| --- | --- |
| `RuntimeException` | Most business errors (callers usually can't recover) — the common choice |
| `Exception` | You want to **force** callers to handle it |
| `Error` / `Throwable` | ❌ Never |

**Useful methods:** `getMessage()`, `getCause()`, `printStackTrace()`, `getSuppressed()`, `getStackTrace()`.

## 8. Exceptions and overriding

An overriding method can throw **the same, fewer or narrower checked** exceptions, or **none**. It can **never** add new or broader checked exceptions. Unchecked exceptions are always allowed.

```java
class Reader     { void read() throws IOException { … } }
class FileReader extends Reader {
    @Override void read() throws FileNotFoundException { … }  // ✅ narrower
    // @Override void read() throws Exception { … }          ❌ broader
}
```

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| General `catch` before a specific one | Unreachable → compile error |
| Catching a checked exception that can't be thrown | Compile error (`Exception` is fine) |
| Multi-catch with related types | `FileNotFoundException \| IOException` → compile error |
| Reassigning `e` in a multi-catch | Not allowed (implicitly final) |
| `return` in `finally` | Overrides the `try`'s return and swallows exceptions |
| Exception thrown in `catch` or `finally` | Replaces the original one (unless try-with-resources suppresses it) |
| try-with-resources close order | **Reverse**, before `catch`/`finally` |
| `throw` vs `throws` | Statement vs declaration |
| Overriding and checked exceptions | Only narrower or none |
| Uncaught checked exception in `main` | Must be declared: `main(...) throws Exception` |
| `NumberFormatException` | Unchecked (extends `IllegalArgumentException`) |

## Key takeaways

- Exceptions are objects that **travel back through the callers** until caught.
- **Checked** = handle or declare; **unchecked** (`RuntimeException`) = usually bugs; **Error** = don't catch.
- Catch **specific before general**; `finally` always runs.
- Prefer **try-with-resources** for anything closeable: reverse-order closing, suppressed exceptions.
- Custom exceptions usually extend `RuntimeException`, and **keep the cause**.
- **Never swallow** an exception with an empty `catch`.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
