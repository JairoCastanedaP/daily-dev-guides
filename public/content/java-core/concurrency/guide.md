# Concurrency & Virtual Threads

> **In one sentence:** **concurrency** lets several tasks make progress at the same time using **threads**; it's powerful but dangerous when threads **share mutable data**, so you protect that data (atomics, locks, immutability), run tasks through **executors**, compose async work with **CompletableFuture**, and use **virtual threads** (Java 21) for huge numbers of I/O-bound tasks.

**OCP 1Z0-830 coverage:** creating and running threads (platform and virtual), thread states, `Runnable`/`Callable`, `ExecutorService` and `Future`, thread safety (`synchronized`, `volatile`, atomics, `Lock`), concurrent collections, `CompletableFuture`, parallel streams, liveness problems (deadlock, starvation, livelock).

## 1. What is a thread?

A **thread** is a path of execution. Your `main` method runs in one; a web server runs each request in its own. With several threads, a program can wait for the network in one while computing in another.

```java
Runnable task = () -> System.out.println("Hello from " + Thread.currentThread().getName());

Thread t = new Thread(task);
t.start();          // ✅ creates a NEW thread, which calls run()
// t.run();         ⚠ just a normal method call in the CURRENT thread
t.join();           // wait for t to finish

Thread.ofVirtual().start(task);          // Java 21: a virtual thread
Thread.startVirtualThread(task);
```

**Thread states:** `NEW` → `RUNNABLE` → (`BLOCKED` / `WAITING` / `TIMED_WAITING`) → `TERMINATED`. A thread can be started **only once** (`IllegalThreadStateException`).

## 2. The core problem: shared mutable state

![Thread A and Thread B both read count = 0, both add 1 and both write 1, so one increment is lost; fixes are AtomicInteger, synchronized or ReentrantLock](race.svg)

```java
private final AtomicInteger visits = new AtomicInteger();
visits.incrementAndGet();                    // atomic ++

private int count;
public synchronized void increment() { count++; }   // one thread at a time per object

private final Lock lock = new ReentrantLock();
lock.lock();
try { count++; } finally { lock.unlock(); }  // always unlock in finally
```

| Tool | Gives you | Use it for |
| --- | --- | --- |
| **Immutable objects** | No shared changes at all | ✅ The best option: records, `List.of` |
| `Atomic*` (`AtomicInteger`, `AtomicLong`, `LongAdder`) | Atomic single-variable updates | Counters, sequences |
| `synchronized` | Mutual exclusion + visibility | Small critical sections |
| `ReentrantLock` | Like synchronized + `tryLock`, timeouts, fairness | When you need more control |
| `volatile` | **Visibility only** (no atomicity) | A flag like `running = false` |
| Concurrent collections | Thread-safe structures | `ConcurrentHashMap`, `CopyOnWriteArrayList`, `BlockingQueue` |

> `synchronized` methods lock on `this`; `static synchronized` methods lock on the **class**. Two threads using **different** lock objects don't block each other.

## 3. ExecutorService: don't create threads by hand

![Seven tasks wait in a queue while three worker threads run them; each submitted task gives back a Future](thread-pool.svg)

```java
try (ExecutorService pool = Executors.newFixedThreadPool(4)) {    // AutoCloseable since Java 19
    Future<Integer> f = pool.submit(() -> expensiveCalculation()); // Callable
    pool.execute(() -> log("fire and forget"));                    // Runnable, no Future
    Integer result = f.get(2, TimeUnit.SECONDS);                   // blocks (with timeout)

    List<Future<String>> all = pool.invokeAll(tasks);              // waits for ALL
    String fastest = pool.invokeAny(tasks);                        // first that succeeds
}
```

| Factory | Threads |
| --- | --- |
| `newFixedThreadPool(n)` | Exactly n |
| `newCachedThreadPool()` | Grows as needed, reuses idle ones |
| `newSingleThreadExecutor()` | One: tasks run in order |
| `newScheduledThreadPool(n)` | Delayed or periodic tasks (`schedule`, `scheduleAtFixedRate`) |
| `newVirtualThreadPerTaskExecutor()` | One **virtual** thread per task (Java 21) |

| `Runnable` | `Callable<V>` |
| --- | --- |
| `void run()` | `V call() throws Exception` |
| No result, no checked exceptions | Result + checked exceptions |

**Shutting down:** `shutdown()` stops accepting tasks but lets submitted ones finish (it doesn't wait: use `awaitTermination`); `shutdownNow()` interrupts running tasks and returns the waiting ones; submitting after shutdown → `RejectedExecutionException`.

## 4. CompletableFuture: compose async work

```widget
{ "type": "flow", "src": "completable-flow.json" }
```

```java
CompletableFuture<BigDecimal> price = CompletableFuture.supplyAsync(() -> pricing.fetch(sku));
CompletableFuture<Integer> stock = CompletableFuture.supplyAsync(() -> inventory.fetch(sku));

Offer offer = price.thenCombine(stock, Offer::new)       // both results
                   .thenApply(Offer::withDiscount)       // transform (like map)
                   .exceptionally(ex -> Offer.unavailable(sku))
                   .join();                              // final value
// also: thenAccept, thenCompose (like flatMap), allOf, anyOf, orTimeout
```

## 5. Virtual threads (Java 21)

![Left: four OS threads, each blocked on I/O. Right: two carrier threads running many virtual threads that unmount while they wait](virtual-threads.svg)

```java
try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    for (Order order : orders) {
        executor.submit(() -> notifyCustomer(order));   // 100,000 tasks? fine
    }
}
```

- Very cheap: **millions** can exist. Don't pool them: create one per task.
- When a virtual thread blocks on I/O, it **unmounts** and frees its carrier (OS) thread.
- Great for **I/O-bound** work (HTTP, databases); no gain for **CPU-bound** work.
- Your code stays simple and blocking-style (no callbacks).

## 6. Liveness problems

| Problem | What happens | Prevention |
| --- | --- | --- |
| **Deadlock** | A holds lock 1 and waits for 2; B holds 2 and waits for 1: both wait forever | Always lock in the same order; `tryLock` with timeout |
| **Starvation** | A thread never gets the resource (others always win) | Fair locks, limit lock duration |
| **Livelock** | Threads keep reacting to each other and never progress | Add randomness/backoff |

## 7. Parallel streams

```java
long count = hugeList.parallelStream().filter(this::isPrime).count();   // splits across cores
```

Use only for **large, CPU-heavy, stateless** work. `forEach` order isn't guaranteed (use `forEachOrdered`); `findAny` may return any element; shared mutable state (e.g. adding to an `ArrayList`) breaks.

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| `t.run()` instead of `t.start()` | Runs in the current thread |
| `start()` twice | `IllegalThreadStateException` |
| `volatile int x; x++` | Not atomic |
| `synchronized` on different objects | No mutual exclusion |
| `shutdown()` | Doesn't stop running tasks nor wait |
| `execute()` vs `submit()` | `execute` takes only `Runnable` and returns `void` |
| `Future.get()` | Blocks; task exceptions arrive wrapped in `ExecutionException` |
| `invokeAll` vs `invokeAny` | All results vs the first successful one |
| `ConcurrentHashMap.put(null, …)` | `NullPointerException` |
| `Lock.lock()` without `finally { unlock(); }` | A failing task keeps the lock forever |
| Parallel stream + `forEach` | Unpredictable order |
| `Thread.sleep()` inside `synchronized` | Keeps the lock while sleeping |

## Key takeaways

- **Threads** run in parallel; `start()` creates one, `run()` doesn't.
- **Shared mutable state** is the enemy: prefer immutability, then atomics, then locks.
- Use **ExecutorService** (`submit`, `Future`, `invokeAll`) instead of raw threads, and **close/shut it down**.
- **CompletableFuture** composes async steps: `supplyAsync`, `thenCombine`, `thenApply`, `exceptionally`, `join`.
- **Virtual threads**: one per task, ideal for I/O-bound work.
- Watch for **deadlocks**: consistent lock order.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
