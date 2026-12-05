# JVM Internals: Memory & GC

> **In one sentence:** the JVM loads your classes **lazily** through a chain of **class loaders**, keeps **objects in the heap** (shared) and **method calls in a stack per thread**, frees unreachable objects with a **generational garbage collector**, and makes hot code fast with the **JIT compiler**.

**OCP 1Z0-830 coverage:** object lifecycle and **eligibility for garbage collection** (an exam classic), stack vs. heap, `System.gc()`. Beyond the exam: memory areas, generations, collectors, class loading, JIT, and the tools you'll use in production.

## 1. Memory areas

![The heap with Eden, two survivor spaces and the old generation, shared by all threads; metaspace and code cache outside the heap; one stack per thread with frames](memory-areas.svg)

| Area | Holds | Shared? | Error when full |
| --- | --- | --- | --- |
| **Heap** | All objects and arrays | ✅ by all threads | `OutOfMemoryError: Java heap space` |
| **Stack** (one per thread) | Frames: local variables, parameters, references, return address | ❌ | `StackOverflowError` |
| **Metaspace** | Class metadata (methods, fields, bytecode) | ✅ | `OutOfMemoryError: Metaspace` |
| **Code cache** | Native code produced by the JIT | ✅ | Performance drops |

```java
void process() {
    int count = 5;                     // stack: the value 5
    Order order = new Order(42);       // stack: the reference · heap: the Order object
    List<Order> list = List.of(order); // heap: the list; stack: another reference
}                                      // the frame disappears; the objects may become unreachable
```

## 2. When can an object be collected?

An object is **eligible for garbage collection** when **no live reference reaches it** from a GC root (local variables on active stacks, static fields, live threads).

![Four lines of code: after a = b the first Order has no references and becomes eligible; after b = null the second Order is still reachable through a](eligibility.svg)

**Ways an object becomes eligible:**

```java
Order o = new Order(1);
o = null;                         // 1. the reference is set to null
o = new Order(2);                 // 2. the reference points to another object (Order 1 is eligible)
void m() { Order t = new Order(3); }   // 3. the variable goes out of scope when m() returns
Order a = new Order(4), b = new Order(5);
a.partner = b; b.partner = a;
a = b = null;                     // 4. an island of objects: they reference each other but nobody reaches them → eligible
```

- **Eligible ≠ collected:** the GC decides **when** (maybe never, if memory is plentiful).
- `System.gc()` is only a **suggestion**. `finalize()` is deprecated: never rely on it.

## 3. Generational garbage collection

![Objects are born in Eden; at a minor GC most die, survivors age in the survivor spaces, and old enough objects are promoted to the old generation](gc.svg)

| Collector | Goal | When |
| --- | --- | --- |
| **G1** (default) | Balance between throughput and pauses | Most applications |
| **ZGC** | Pauses of about a millisecond, even with huge heaps | Latency-sensitive services |
| **Parallel** | Maximum throughput, longer pauses | Batch jobs |
| **Serial** | Simple, single-threaded | Small containers, tiny heaps |

```bash
java -Xms512m -Xmx2g -Xss1m -XX:+UseZGC -Xlog:gc -XX:+HeapDumpOnOutOfMemoryError -jar app.jar
```

## 4. Class loading

```widget
{ "type": "flow", "src": "classload-flow.json" }
```

| Phase | What happens |
| --- | --- |
| **Loading** | Find the `.class` bytes (with parent-first delegation) |
| **Linking** | **Verify** the bytecode, **prepare** static fields with defaults, **resolve** references |
| **Initialization** | Run static initializers and `static { }` blocks, once, on first active use |

`ClassNotFoundException`: you asked for a class by name (`Class.forName`) and it's not there. `NoClassDefFoundError`: a class that existed at compile time is missing at runtime.

## 5. The JIT compiler

1. The JVM starts by **interpreting** bytecode (fast startup).
2. It counts how often each method runs; **hot** methods are compiled to native code by **C1** (quick) and later **C2** (highly optimized): inlining, escape analysis, loop unrolling…
3. That's why benchmarks need a **warm-up**, and why the first requests to a new instance are slower.

## 6. Tools for production

| Tool | Use it to |
| --- | --- |
| `jcmd <pid> GC.heap_info` / `Thread.print` | Inspect a running JVM |
| `jstat -gc <pid> 1s` | Watch GC activity live |
| Heap dump (`jcmd <pid> GC.heap_dump`) + Eclipse MAT / VisualVM | Find memory leaks |
| **Java Flight Recorder** (`-XX:StartFlightRecording`) + JDK Mission Control | Low-overhead profiling |
| Actuator / Micrometer JVM metrics | Heap, GC pauses, threads in dashboards |

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| "How many objects are eligible after line X?" | Draw the references after **every** line |
| Reassigning a reference | The old object may become eligible |
| Objects referencing each other | Still eligible if unreachable (islands) |
| `String` literals | Live in the String pool; typically not counted as eligible in exam questions |
| `System.gc()` | Doesn't guarantee anything |
| Eligible vs. collected | Eligible doesn't mean it has been (or will be) collected |
| Local variables | Live on the stack until the method returns |
| `finalize()` | Deprecated; may never run |

## Key takeaways

- **Objects → heap** (shared); **local variables and calls → one stack per thread**.
- An object is **eligible for GC** when no live reference can reach it; you can't force collection.
- **Generational GC**: most objects die young in Eden; survivors are promoted to the old generation. **G1** is the default, **ZGC** for low pauses.
- Classes are loaded **lazily** with **parent-first delegation**: load → link → initialize.
- The **JIT** compiles hot code at runtime: Java gets faster after warming up.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
