# Streams y Optional

> **En una frase:** un **stream** es un pipeline que toma elementos de una **fuente**, los pasa por **operaciones intermedias** (`filter`, `map`, `sorted`…) y produce un resultado con **una operación terminal** (`toList`, `collect`, `count`…); es **perezoso**, de un solo uso y nunca cambia la fuente. **Optional** es una caja que puede estar vacía, usada para devolver "quizá no hay resultado" de forma segura.

**Cobertura OCP 1Z0-830:** crear streams, operaciones intermedias y terminales, evaluación perezosa y cortocircuito, streams primitivos, `reduce`, `Collectors` (`toList`, `toMap`, `groupingBy`, `partitioningBy`, `joining`…), `Optional` y sus versiones primitivas, streams paralelos.

## 1. La idea

```java
// Imperativo: CÓMO hacerlo, paso a paso
List<String> result = new ArrayList<>();
for (Order o : orders) {
    if (o.isPaid()) result.add(o.customer().toUpperCase());
}
Collections.sort(result);

// Declarativo: QUÉ quieres
List<String> result = orders.stream()
        .filter(Order::isPaid)
        .map(o -> o.customer().toUpperCase())
        .sorted()
        .toList();
```

![Los números del 1 al 6 pasan por filter (solo pasan 2, 4 y 6), map los multiplica por 10, sorted los invierte y toList recoge 60, 40 y 20](pipeline.es.svg)

## 2. Crear streams

```java
list.stream();                          // desde cualquier Collection
Stream.of("a", "b", "c");               // desde valores
Arrays.stream(array);                   // desde un arreglo
IntStream.range(0, 5);                  // 0,1,2,3,4      (fin excluido)
IntStream.rangeClosed(1, 5);            // 1,2,3,4,5      (fin incluido)
Stream.iterate(1, n -> n * 2).limit(5); // 1,2,4,8,16     (¡infinito sin limit!)
Stream.iterate(1, n -> n < 100, n -> n * 2);   // con condición (Java 9)
Stream.generate(Math::random).limit(3); // supplier infinito
Files.lines(path);                      // líneas de un archivo (ciérralo: try-with-resources)
```

## 3. Operaciones intermedias (devuelven un stream nuevo)

| Operación | Hace | Ejemplo |
| --- | --- | --- |
| `filter(Predicate)` | Conserva los que cumplen | `filter(o -> o.total() > 100)` |
| `map(Function)` | Transforma cada elemento | `map(Order::customer)` |
| `flatMap(Function)` | Un elemento → muchos, aplanados | `flatMap(o -> o.lines().stream())` |
| `distinct()` | Quita duplicados (`equals`) | |
| `sorted()` / `sorted(Comparator)` | Ordena | `sorted(Comparator.comparing(Order::date))` |
| `limit(n)` / `skip(n)` | Primeros n / saltar n | Paginación |
| `takeWhile` / `dropWhile` | Mientras se cumple una condición (Java 9) | En datos ordenados |
| `peek(Consumer)` | Mira cada elemento (depuración) | `peek(System.out::println)` |
| `mapToInt` / `mapToObj` / `boxed()` | Cambia entre streams de objetos y primitivos | `mapToInt(String::length)` |

## 4. Operaciones terminales (producen el resultado)

| Operación | Devuelve | Nota |
| --- | --- | --- |
| `toList()` | `List<T>` (no modificable) | Java 16 |
| `collect(Collector)` | Lo que sea | Ver sección 6 |
| `forEach(Consumer)` | `void` | |
| `count()` | `long` | |
| `min(Comparator)` / `max(Comparator)` | `Optional<T>` | |
| `findFirst()` / `findAny()` | `Optional<T>` | Cortocircuito |
| `anyMatch` / `allMatch` / `noneMatch` | `boolean` | Cortocircuito; con un stream vacío: `false` / `true` / `true` |
| `reduce(identidad, op)` | `T` | `reduce(0, Integer::sum)` |
| `reduce(op)` | `Optional<T>` | Sin identidad: el stream podría estar vacío |

## 5. Perezoso, un elemento a la vez

```widget
{ "type": "flow", "src": "lazy-flow.json" }
```

- **Nada corre** hasta que se llama una operación terminal.
- Los elementos fluyen **uno a la vez** por todo el pipeline.
- Las operaciones de **cortocircuito** (`findFirst`, `anyMatch`, `limit`…) se detienen antes, lo que además hace usables los streams infinitos.
- Un stream se puede consumir **solo una vez**: una segunda operación terminal lanza `IllegalStateException`.

## 6. Collectors

```java
import static java.util.stream.Collectors.*;

names.stream().collect(joining(", ", "[", "]"));          // "[Ana, Bob]"
orders.stream().collect(toSet());
orders.stream().collect(toMap(Order::id, Order::total));   // llave duplicada → IllegalStateException
orders.stream().collect(toMap(Order::customer, Order::total, BigDecimal::add));   // combina duplicados
orders.stream().collect(groupingBy(Order::status));                          // Map<Status, List<Order>>
orders.stream().collect(groupingBy(Order::status, counting()));             // Map<Status, Long>
orders.stream().collect(groupingBy(Order::country, mapping(Order::customer, toSet())));
orders.stream().collect(partitioningBy(o -> o.total() > 100));              // Map<Boolean, List<Order>>
orders.stream().collect(averagingDouble(Order::total));
```

![Siete órdenes se agrupan por estado en PAID (o1, o4, o6, o7), PENDING (o2, o5) y CANCELLED (o3), con conteos 4, 2 y 1](grouping.es.svg)

## 7. Streams primitivos

```java
IntStream.of(3, 5, 7).sum();                       // 15 (int)
IntStream.of(3, 5, 7).average();                   // OptionalDouble[5.0]
IntStream.of(3, 5, 7).max();                       // OptionalInt[7]
IntStream.of(3, 5, 7).summaryStatistics();         // count, sum, min, average, max
orders.stream().mapToDouble(Order::total).sum();
IntStream.range(0, 3).boxed().toList();            // List<Integer>
```

`IntStream`, `LongStream` y `DoubleStream` evitan el boxing y agregan `sum`, `average`, `range`. Sus optionals son `OptionalInt`, `OptionalLong`, `OptionalDouble` (`getAsInt()`…).

## 8. Optional

![Un Optional con "Ana" pasa por map a "ANA" y orElse devuelve "ANA"; un Optional vacío se salta map y orElse devuelve "guest"; get() lanza excepción si está vacío, orElseThrow() da una excepción clara, orElseGet calcula el valor por defecto solo si está vacío](optional.es.svg)

```java
Optional<User> user = repo.findById(42);

user.isPresent(); user.isEmpty();
user.ifPresent(u -> send(u));
user.ifPresentOrElse(u -> send(u), () -> log.warn("missing"));
user.map(User::email).orElse("no-email");
user.filter(User::isActive).orElseThrow(() -> new UserNotFoundException(42));
user.flatMap(User::manager);           // cuando la función ya devuelve un Optional

Optional.of(value);                    // value NO debe ser null (NPE)
Optional.ofNullable(value);            // vacío si es null
Optional.empty();
```

| ✅ Usa Optional para | ❌ No lo uses para |
| --- | --- |
| Tipos de retorno que pueden no tener resultado (`findById`) | Campos, parámetros de métodos, colecciones (`Optional<List>`) |
| Encadenar `map`/`filter`/`orElse` | Reemplazar cada verificación de `null` |

## 9. Streams paralelos (en breve)

`list.parallelStream()` o `.parallel()` reparte el trabajo entre hilos. Solo vale la pena para trabajo **grande, intensivo en CPU e independiente**; el orden de `forEach` no está garantizado (usa `forEachOrdered`), y el estado mutable compartido causa bugs.

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| Sin operación terminal | Nada corre (ni siquiera `peek`) |
| Reusar un stream | `IllegalStateException` |
| Resultado de `toList()` | No modificable |
| `toMap` con llaves duplicadas | `IllegalStateException` salvo que pases una función de combinación |
| `reduce` sin identidad | Devuelve `Optional` |
| `average()` en `IntStream` | `OptionalDouble`, incluso con ints |
| `sum()` en `Stream<Integer>` | No existe: usa `mapToInt(…).sum()` |
| `Optional.of(null)` | `NullPointerException` |
| `optional.get()` vacío | `NoSuchElementException` |
| `orElse(costoso())` | Siempre se evalúa; usa `orElseGet` |
| `allMatch` en un stream vacío | `true` |
| `Stream.iterate(…)` sin `limit` + `count()` | Nunca termina |
| `sorted()` con objetos no Comparable | `ClassCastException` en ejecución |
| `IntStream.range(1, 5)` | Del 1 al 4 (`rangeClosed` incluye el 5) |

## Puntos clave

- **Fuente → operaciones intermedias → una operación terminal**; la fuente nunca cambia.
- Los streams son **perezosos**, procesan los elementos **uno por uno** y pueden hacer **cortocircuito**.
- Un stream es de **un solo uso**.
- Los **Collectors** dan forma al resultado: `toList`, `toMap`, `groupingBy`, `partitioningBy`, `joining`, `counting`…
- **Streams primitivos** para números: `sum`, `average` (`OptionalDouble`), `range`.
- **Optional** para "quizá no hay resultado": prefiere `map`, `orElse`/`orElseGet`, `orElseThrow` antes que `get()`.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
