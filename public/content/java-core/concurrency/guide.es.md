# Concurrencia e hilos virtuales

> **En una frase:** la **concurrencia** permite que varias tareas avancen al mismo tiempo usando **hilos**; es poderosa pero peligrosa cuando los hilos **comparten datos mutables**, así que proteges esos datos (atómicos, locks, inmutabilidad), ejecutas tareas con **executors**, compones trabajo asíncrono con **CompletableFuture** y usas **hilos virtuales** (Java 21) para enormes cantidades de tareas de I/O.

**Cobertura OCP 1Z0-830:** crear y ejecutar hilos (de plataforma y virtuales), estados de un hilo, `Runnable`/`Callable`, `ExecutorService` y `Future`, seguridad entre hilos (`synchronized`, `volatile`, atómicos, `Lock`), colecciones concurrentes, `CompletableFuture`, streams paralelos, problemas de vivacidad (deadlock, inanición, livelock).

## 1. ¿Qué es un hilo?

Un **hilo** es un camino de ejecución. Tu método `main` corre en uno; un servidor web ejecuta cada petición en el suyo. Con varios hilos, un programa puede esperar a la red en uno mientras calcula en otro.

```java
Runnable task = () -> System.out.println("Hello from " + Thread.currentThread().getName());

Thread t = new Thread(task);
t.start();          // ✅ crea un hilo NUEVO, que llama a run()
// t.run();         ⚠ solo una llamada normal en el hilo ACTUAL
t.join();           // espera a que t termine

Thread.ofVirtual().start(task);          // Java 21: un hilo virtual
Thread.startVirtualThread(task);
```

**Estados de un hilo:** `NEW` → `RUNNABLE` → (`BLOCKED` / `WAITING` / `TIMED_WAITING`) → `TERMINATED`. Un hilo se puede iniciar **solo una vez** (`IllegalThreadStateException`).

## 2. El problema central: estado mutable compartido

![El hilo A y el hilo B leen count = 0, ambos suman 1 y ambos escriben 1, así que se pierde un incremento; las soluciones son AtomicInteger, synchronized o ReentrantLock](race.es.svg)

```java
private final AtomicInteger visits = new AtomicInteger();
visits.incrementAndGet();                    // ++ atómico

private int count;
public synchronized void increment() { count++; }   // un hilo a la vez por objeto

private final Lock lock = new ReentrantLock();
lock.lock();
try { count++; } finally { lock.unlock(); }  // desbloquea siempre en finally
```

| Herramienta | Te da | Úsala para |
| --- | --- | --- |
| **Objetos inmutables** | Ningún cambio compartido | ✅ La mejor opción: records, `List.of` |
| `Atomic*` (`AtomicInteger`, `AtomicLong`, `LongAdder`) | Actualizaciones atómicas de una variable | Contadores, secuencias |
| `synchronized` | Exclusión mutua + visibilidad | Secciones críticas pequeñas |
| `ReentrantLock` | Como synchronized + `tryLock`, timeouts, equidad | Cuando necesitas más control |
| `volatile` | **Solo visibilidad** (sin atomicidad) | Una bandera como `running = false` |
| Colecciones concurrentes | Estructuras seguras entre hilos | `ConcurrentHashMap`, `CopyOnWriteArrayList`, `BlockingQueue` |

> Los métodos `synchronized` bloquean sobre `this`; los `static synchronized` bloquean sobre la **clase**. Dos hilos que usan objetos de lock **distintos** no se bloquean entre sí.

## 3. ExecutorService: no crees hilos a mano

![Siete tareas esperan en una cola mientras tres hilos trabajadores las ejecutan; cada tarea enviada devuelve un Future](thread-pool.es.svg)

```java
try (ExecutorService pool = Executors.newFixedThreadPool(4)) {    // AutoCloseable desde Java 19
    Future<Integer> f = pool.submit(() -> expensiveCalculation()); // Callable
    pool.execute(() -> log("fire and forget"));                    // Runnable, sin Future
    Integer result = f.get(2, TimeUnit.SECONDS);                   // bloquea (con timeout)

    List<Future<String>> all = pool.invokeAll(tasks);              // espera a TODAS
    String fastest = pool.invokeAny(tasks);                        // la primera que tenga éxito
}
```

| Fábrica | Hilos |
| --- | --- |
| `newFixedThreadPool(n)` | Exactamente n |
| `newCachedThreadPool()` | Crece según haga falta, reutiliza los ociosos |
| `newSingleThreadExecutor()` | Uno: las tareas corren en orden |
| `newScheduledThreadPool(n)` | Tareas con retraso o periódicas (`schedule`, `scheduleAtFixedRate`) |
| `newVirtualThreadPerTaskExecutor()` | Un hilo **virtual** por tarea (Java 21) |

| `Runnable` | `Callable<V>` |
| --- | --- |
| `void run()` | `V call() throws Exception` |
| Sin resultado, sin excepciones checked | Resultado + excepciones checked |

**Apagar:** `shutdown()` deja de aceptar tareas pero deja terminar las enviadas (no espera: usa `awaitTermination`); `shutdownNow()` interrumpe las tareas en curso y devuelve las que esperaban; enviar después de apagar → `RejectedExecutionException`.

## 4. CompletableFuture: componer trabajo asíncrono

```widget
{ "type": "flow", "src": "completable-flow.json" }
```

```java
CompletableFuture<BigDecimal> price = CompletableFuture.supplyAsync(() -> pricing.fetch(sku));
CompletableFuture<Integer> stock = CompletableFuture.supplyAsync(() -> inventory.fetch(sku));

Offer offer = price.thenCombine(stock, Offer::new)       // ambos resultados
                   .thenApply(Offer::withDiscount)       // transformar (como map)
                   .exceptionally(ex -> Offer.unavailable(sku))
                   .join();                              // valor final
// también: thenAccept, thenCompose (como flatMap), allOf, anyOf, orTimeout
```

## 5. Hilos virtuales (Java 21)

![Izquierda: cuatro hilos del SO, cada uno bloqueado en I/O. Derecha: dos hilos portadores ejecutando muchos hilos virtuales que se desmontan mientras esperan](virtual-threads.es.svg)

```java
try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    for (Order order : orders) {
        executor.submit(() -> notifyCustomer(order));   // ¿100.000 tareas? sin problema
    }
}
```

- Muy baratos: pueden existir **millones**. No hagas pool de ellos: crea uno por tarea.
- Cuando un hilo virtual se bloquea en I/O, se **desmonta** y libera su hilo portador (del SO).
- Ideales para trabajo de **I/O** (HTTP, bases de datos); no ayudan en trabajo de **CPU**.
- Tu código sigue siendo simple y de estilo bloqueante (sin callbacks).

## 6. Problemas de vivacidad

| Problema | Qué pasa | Prevención |
| --- | --- | --- |
| **Deadlock** | A tiene el lock 1 y espera el 2; B tiene el 2 y espera el 1: ambos esperan para siempre | Bloquea siempre en el mismo orden; `tryLock` con timeout |
| **Inanición** | Un hilo nunca obtiene el recurso (otros siempre ganan) | Locks justos, limitar la duración del lock |
| **Livelock** | Los hilos reaccionan entre sí sin parar y nunca avanzan | Agregar aleatoriedad/espera |

## 7. Streams paralelos

```java
long count = hugeList.parallelStream().filter(this::isPrime).count();   // reparte entre núcleos
```

Úsalos solo para trabajo **grande, intensivo en CPU y sin estado**. El orden de `forEach` no está garantizado (usa `forEachOrdered`); `findAny` puede devolver cualquier elemento; el estado mutable compartido (p. ej. agregar a un `ArrayList`) se rompe.

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| `t.run()` en lugar de `t.start()` | Corre en el hilo actual |
| `start()` dos veces | `IllegalThreadStateException` |
| `volatile int x; x++` | No es atómico |
| `synchronized` sobre objetos distintos | No hay exclusión mutua |
| `shutdown()` | No detiene las tareas en curso ni espera |
| `execute()` vs `submit()` | `execute` solo recibe `Runnable` y devuelve `void` |
| `Future.get()` | Bloquea; las excepciones de la tarea llegan envueltas en `ExecutionException` |
| `invokeAll` vs `invokeAny` | Todos los resultados vs el primero exitoso |
| `ConcurrentHashMap.put(null, …)` | `NullPointerException` |
| `Lock.lock()` sin `finally { unlock(); }` | Una tarea que falla se queda con el lock para siempre |
| Stream paralelo + `forEach` | Orden impredecible |
| `Thread.sleep()` dentro de `synchronized` | Conserva el lock mientras duerme |

## Puntos clave

- Los **hilos** corren en paralelo; `start()` crea uno, `run()` no.
- El **estado mutable compartido** es el enemigo: prefiere inmutabilidad, luego atómicos, luego locks.
- Usa **ExecutorService** (`submit`, `Future`, `invokeAll`) en lugar de hilos sueltos, y **ciérralo/apágalo**.
- **CompletableFuture** compone pasos asíncronos: `supplyAsync`, `thenCombine`, `thenApply`, `exceptionally`, `join`.
- **Hilos virtuales**: uno por tarea, ideales para trabajo de I/O.
- Cuidado con los **deadlocks**: orden de locks consistente.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
