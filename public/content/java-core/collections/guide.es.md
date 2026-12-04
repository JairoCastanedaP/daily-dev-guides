# Collections Framework

> **En una frase:** el Collections Framework te da estructuras de datos listas para usar detrás de unas pocas **interfaces**: **List** (ordenada, con duplicados), **Set** (únicos), **Deque** (cola/pila) y **Map** (llave → valor); elige la interfaz según el comportamiento que necesitas y la implementación según el rendimiento.

**Cobertura OCP 1Z0-830:** `List`, `Set`, `Queue`/`Deque`, `Map` y sus implementaciones principales; colecciones inmutables (`List.of`, `copyOf`); `equals`/`hashCode`; `Comparable` y `Comparator`; ordenar y buscar; recorrer y modificar; colecciones secuenciadas (Java 21).

## 1. ¿Por qué no solo arreglos?

```java
String[] names = new String[3];      // tamaño fijo para siempre
names[3] = "Eve";                    // 💥 ArrayIndexOutOfBoundsException

List<String> list = new ArrayList<>();   // crece según haga falta
list.add("Ana"); list.add("Bob"); list.add("Eve");
```

Las colecciones **crecen**, ofrecen métodos útiles (`contains`, `sort`, `remove`…) y vienen en formas optimizadas para trabajos distintos.

## 2. La familia

Presiona **Play**:

```widget
{ "type": "uml", "src": "collections-uml.json" }
```

| Implementación | Orden | Duplicados | `null` | Rápida en |
| --- | --- | --- | --- | --- |
| `ArrayList` | Inserción (por índice) | ✅ | ✅ | `get(i)`, agregar al final |
| `LinkedList` | Inserción | ✅ | ✅ | Agregar/quitar en los extremos |
| `HashSet` | ❌ ninguno | ❌ | uno | `contains`, `add` |
| `LinkedHashSet` | Inserción | ❌ | uno | Lo mismo + orden predecible |
| `TreeSet` | **Ordenado** | ❌ | ❌ | Rangos: `first`, `ceiling`, `headSet` |
| `ArrayDeque` | Inserción (ambos extremos) | ✅ | ❌ | Cola y pila |
| `HashMap` | ❌ ninguno | Llaves únicas | una llave | `get`, `put` |
| `LinkedHashMap` | Inserción | Llaves únicas | una llave | Lo mismo + orden predecible |
| `TreeMap` | **Llaves ordenadas** | Llaves únicas | ❌ llaves | Rangos de llaves |

> 💡 Declara las variables con la **interfaz**: `List<String> names = new ArrayList<>();`. Así, cambiar la implementación después es cambiar una palabra.

## 3. Elegir una

![Árbol de decisión: pares llave-valor llevan a TreeMap (ordenado) o HashMap; elementos únicos llevan a HashSet; una cola o pila lleva a ArrayDeque; si no, ArrayList](choose.es.svg)

## 4. Métodos que usarás todos los días

```java
// List
list.add("x"); list.add(0, "first"); list.get(1); list.set(1, "y");
list.remove(0);                       // por ÍNDICE
list.remove("y");                     // por VALOR (equals)
list.indexOf("x"); list.contains("x"); list.size(); list.isEmpty();
list.removeIf(s -> s.isBlank());      // ✅ eliminación segura mientras "recorres"

// Map
map.put("apple", 10);                 // devuelve el valor anterior (o null)
map.get("pear");                      // null si no existe
map.getOrDefault("pear", 0);
map.putIfAbsent("pear", 5);
map.merge("apple", 1, Integer::sum);  // suma 1 (o pone 1 si no existe)
map.computeIfAbsent("fruits", k -> new ArrayList<>()).add("kiwi");
for (Map.Entry<String, Integer> e : map.entrySet()) { e.getKey(); e.getValue(); }
map.keySet(); map.values();

// Deque
queue.offer(x); queue.poll(); queue.peek();      // FIFO (null cuando está vacía)
stack.push(x); stack.pop(); stack.peek();        // LIFO
```

**Java 21: colecciones secuenciadas** — `List`, `Deque`, `LinkedHashSet`, `LinkedHashMap`, `TreeSet`, `TreeMap` comparten `getFirst()`, `getLast()`, `addFirst()`, `removeLast()`, `reversed()`…

## 5. Colecciones inmutables

```java
List<String> a = List.of("x", "y");          // inmutable, sin nulls
Set<Integer> b = Set.of(1, 2, 3);            // inmutable, duplicados → IllegalArgumentException
Map<String, Integer> c = Map.of("a", 1, "b", 2);
List<String> d = List.copyOf(mutableList);   // copia inmutable
List<String> e = Arrays.asList("x", "y");    // TAMAÑO FIJO: set() ✅, add/remove ❌, respaldada por el arreglo
List<String> f = Collections.unmodifiableList(list);   // VISTA de solo lectura: los cambios en 'list' se siguen viendo
```

| Fábrica | `add`/`remove` | `set` | `null` |
| --- | --- | --- | --- |
| `List.of`, `List.copyOf` | ❌ `UnsupportedOperationException` | ❌ | ❌ `NullPointerException` |
| `Arrays.asList` | ❌ | ✅ (también cambia el arreglo) | ✅ |
| `new ArrayList<>(…)` | ✅ | ✅ | ✅ |

## 6. equals y hashCode: el contrato

![Un HashMap con 8 cubetas: "Ana" y "Eve" van a la cubeta 5, "Bob" a la cubeta 2; get("Eve") usa hashCode para encontrar la cubeta 5 y equals para elegir la entrada](hashmap.es.svg)

```widget
{ "type": "flow", "src": "hashset-flow.json" }
```

**El contrato:**
1. Si `a.equals(b)`, entonces `a.hashCode() == b.hashCode()`. (Lo contrario no se exige: las colisiones están permitidas.)
2. Sobrescribe **ambos o ninguno**, con base en los **mismos campos**.
3. Nunca cambies un campo usado en `equals`/`hashCode` mientras el objeto está dentro de un `HashSet` o es llave de un `HashMap`.

> Los records generan un `equals` y un `hashCode` correctos automáticamente.

## 7. Ordenar: Comparable y Comparator

```java
// Comparable: el orden NATURAL, definido dentro de la clase (uno por clase)
public record Product(String name, BigDecimal price) implements Comparable<Product> {
    public int compareTo(Product other) { return name.compareTo(other.name); }
}
Collections.sort(products);                  // usa compareTo

// Comparator: cualquier orden, definido FUERA de la clase (tantos como quieras)
products.sort(Comparator.comparing(Product::price));                        // por precio
products.sort(Comparator.comparing(Product::price).reversed());             // el más caro primero
products.sort(Comparator.comparing(Product::category)
                        .thenComparing(Product::price)
                        .thenComparing(Product::name));                      // desempates
products.sort(Comparator.comparing(Product::discount, Comparator.nullsLast(Comparator.naturalOrder())));
```

| | `Comparable<T>` | `Comparator<T>` |
| --- | --- | --- |
| Método | `int compareTo(T o)` | `int compare(T a, T b)` |
| Paquete | `java.lang` | `java.util` |
| Dónde | Dentro de la clase | Afuera (lambda, referencia a método) |
| Cuántos | Un orden natural | Ilimitados |

`compareTo`/`compare` devuelven **negativo** (el primero va antes), **0** (iguales) o **positivo** (el primero va después). `Collections.binarySearch` necesita una lista **ordenada**.

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| `list.remove(1)` en una `List<Integer>` | Quita el **índice** 1, no el valor 1 |
| `List.of(...).add(...)` | `UnsupportedOperationException` |
| `List.of(null)`, `Map.of("a", null)` | `NullPointerException` |
| `Set.of(1, 1)` / `Map.of("a", 1, "a", 2)` | `IllegalArgumentException` (duplicados) |
| `Arrays.asList(...).add(...)` | `UnsupportedOperationException` (tamaño fijo) |
| Eliminar en un for-each | `ConcurrentModificationException`: usa `removeIf` o `Iterator.remove()` |
| `equals` sin `hashCode` | Duplicados en `HashSet`, llaves perdidas en `HashMap` |
| `TreeSet`/`TreeMap` con elementos no comparables | `ClassCastException` en ejecución (salvo que pases un `Comparator`) |
| `map.get(inexistente)` | Devuelve `null`, no una excepción |
| `Map` y `Collection` | `Map` **no** es una `Collection` (sin `add`, no es `Iterable`) |
| `queue.poll()` vs `queue.remove()` en una cola vacía | `null` vs `NoSuchElementException` |
| `Collections.binarySearch` en una lista sin ordenar | Resultado indefinido |

## Puntos clave

- **List** = ordenada con duplicados; **Set** = únicos; **Deque** = cola/pila; **Map** = llave → valor (no es una `Collection`).
- Por defecto: **`ArrayList`, `HashSet`, `HashMap`, `ArrayDeque`**; las versiones `Linked…` conservan el orden de inserción, las `Tree…` mantienen el orden.
- `List.of` y compañía son **inmutables** y rechazan `null`.
- Sobrescribe **`equals` y `hashCode` juntos** (o usa records); mantén las llaves inmutables.
- **Comparable** = orden natural dentro de la clase; **Comparator** = cualquier orden, encadenable con `thenComparing` y `reversed`.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
