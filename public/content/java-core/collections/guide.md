# Collections Framework

> **In one sentence:** the Collections Framework gives you ready-made data structures behind a few **interfaces**: **List** (ordered, duplicates), **Set** (unique), **Deque** (queue/stack) and **Map** (key → value); pick the interface for the behavior you need and the implementation for the performance.

**OCP 1Z0-830 coverage:** `List`, `Set`, `Queue`/`Deque`, `Map` and their main implementations; immutable collections (`List.of`, `copyOf`); `equals`/`hashCode`; `Comparable` and `Comparator`; sorting and searching; iteration and modification; sequenced collections (Java 21).

## 1. Why not just arrays?

```java
String[] names = new String[3];      // fixed size forever
names[3] = "Eve";                    // 💥 ArrayIndexOutOfBoundsException

List<String> list = new ArrayList<>();   // grows as needed
list.add("Ana"); list.add("Bob"); list.add("Eve");
```

Collections **grow**, offer useful methods (`contains`, `sort`, `remove`…), and come in shapes optimized for different jobs.

## 2. The family

Press **Play**:

```widget
{ "type": "uml", "src": "collections-uml.json" }
```

| Implementation | Order | Duplicates | `null` | Fast at |
| --- | --- | --- | --- | --- |
| `ArrayList` | Insertion (by index) | ✅ | ✅ | `get(i)`, adding at the end |
| `LinkedList` | Insertion | ✅ | ✅ | Adding/removing at the ends |
| `HashSet` | ❌ none | ❌ | one | `contains`, `add` |
| `LinkedHashSet` | Insertion | ❌ | one | Same + predictable order |
| `TreeSet` | **Sorted** | ❌ | ❌ | Ranges: `first`, `ceiling`, `headSet` |
| `ArrayDeque` | Insertion (both ends) | ✅ | ❌ | Queue and stack |
| `HashMap` | ❌ none | Unique keys | one key | `get`, `put` |
| `LinkedHashMap` | Insertion | Unique keys | one key | Same + predictable order |
| `TreeMap` | **Sorted keys** | Unique keys | ❌ keys | Ranges of keys |

> 💡 Declare variables with the **interface**: `List<String> names = new ArrayList<>();`. Changing the implementation later is then a one-word change.

## 3. Choosing one

![Decision tree: key-value pairs lead to TreeMap (sorted) or HashMap; unique elements lead to HashSet; a queue or stack leads to ArrayDeque; otherwise ArrayList](choose.svg)

## 4. Methods you'll use every day

```java
// List
list.add("x"); list.add(0, "first"); list.get(1); list.set(1, "y");
list.remove(0);                       // by INDEX
list.remove("y");                     // by VALUE (equals)
list.indexOf("x"); list.contains("x"); list.size(); list.isEmpty();
list.removeIf(s -> s.isBlank());      // ✅ safe removal while "iterating"

// Map
map.put("apple", 10);                 // returns the previous value (or null)
map.get("pear");                      // null if missing
map.getOrDefault("pear", 0);
map.putIfAbsent("pear", 5);
map.merge("apple", 1, Integer::sum);  // add 1 (or put 1 if absent)
map.computeIfAbsent("fruits", k -> new ArrayList<>()).add("kiwi");
for (Map.Entry<String, Integer> e : map.entrySet()) { e.getKey(); e.getValue(); }
map.keySet(); map.values();

// Deque
queue.offer(x); queue.poll(); queue.peek();      // FIFO (null when empty)
stack.push(x); stack.pop(); stack.peek();        // LIFO
```

**Java 21: sequenced collections** — `List`, `Deque`, `LinkedHashSet`, `LinkedHashMap`, `TreeSet`, `TreeMap` share `getFirst()`, `getLast()`, `addFirst()`, `removeLast()`, `reversed()`…

## 5. Immutable collections

```java
List<String> a = List.of("x", "y");          // immutable, no nulls
Set<Integer> b = Set.of(1, 2, 3);            // immutable, duplicates → IllegalArgumentException
Map<String, Integer> c = Map.of("a", 1, "b", 2);
List<String> d = List.copyOf(mutableList);   // immutable copy
List<String> e = Arrays.asList("x", "y");    // FIXED SIZE: set() ✅, add/remove ❌, backed by the array
List<String> f = Collections.unmodifiableList(list);   // read-only VIEW: changes to 'list' still show
```

| Factory | `add`/`remove` | `set` | `null` |
| --- | --- | --- | --- |
| `List.of`, `List.copyOf` | ❌ `UnsupportedOperationException` | ❌ | ❌ `NullPointerException` |
| `Arrays.asList` | ❌ | ✅ (also changes the array) | ✅ |
| `new ArrayList<>(…)` | ✅ | ✅ | ✅ |

## 6. equals and hashCode: the contract

![A HashMap with 8 buckets: "Ana" and "Eve" go to bucket 5, "Bob" to bucket 2; get("Eve") uses hashCode to find bucket 5 and equals to pick the entry](hashmap.svg)

```widget
{ "type": "flow", "src": "hashset-flow.json" }
```

**The contract:**
1. If `a.equals(b)`, then `a.hashCode() == b.hashCode()`. (The reverse isn't required: collisions are allowed.)
2. Override **both or neither**, based on the **same fields**.
3. Never change a field used in `equals`/`hashCode` while the object is inside a `HashSet` or is a `HashMap` key.

> Records generate a correct `equals` and `hashCode` automatically.

## 7. Sorting: Comparable and Comparator

```java
// Comparable: the NATURAL order, defined inside the class (one per class)
public record Product(String name, BigDecimal price) implements Comparable<Product> {
    public int compareTo(Product other) { return name.compareTo(other.name); }
}
Collections.sort(products);                  // uses compareTo

// Comparator: any order, defined OUTSIDE the class (as many as you want)
products.sort(Comparator.comparing(Product::price));                        // by price
products.sort(Comparator.comparing(Product::price).reversed());             // most expensive first
products.sort(Comparator.comparing(Product::category)
                        .thenComparing(Product::price)
                        .thenComparing(Product::name));                      // tie-breakers
products.sort(Comparator.comparing(Product::discount, Comparator.nullsLast(Comparator.naturalOrder())));
```

| | `Comparable<T>` | `Comparator<T>` |
| --- | --- | --- |
| Method | `int compareTo(T o)` | `int compare(T a, T b)` |
| Package | `java.lang` | `java.util` |
| Where | Inside the class | Outside (lambda, method reference) |
| How many | One natural order | Unlimited |

`compareTo`/`compare` return **negative** (first goes before), **0** (equal) or **positive** (first goes after). `Collections.binarySearch` needs a **sorted** list.

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| `list.remove(1)` on a `List<Integer>` | Removes **index** 1, not the value 1 |
| `List.of(...).add(...)` | `UnsupportedOperationException` |
| `List.of(null)`, `Map.of("a", null)` | `NullPointerException` |
| `Set.of(1, 1)` / `Map.of("a", 1, "a", 2)` | `IllegalArgumentException` (duplicates) |
| `Arrays.asList(...).add(...)` | `UnsupportedOperationException` (fixed size) |
| Removing in a for-each | `ConcurrentModificationException`: use `removeIf` or `Iterator.remove()` |
| `equals` without `hashCode` | Duplicates in `HashSet`, lost keys in `HashMap` |
| `TreeSet`/`TreeMap` with non-comparable elements | `ClassCastException` at runtime (unless you pass a `Comparator`) |
| `map.get(missing)` | Returns `null`, not an exception |
| `Map` and `Collection` | `Map` is **not** a `Collection` (no `add`, not `Iterable`) |
| `queue.poll()` vs `queue.remove()` on an empty queue | `null` vs `NoSuchElementException` |
| `Collections.binarySearch` on an unsorted list | Undefined result |

## Key takeaways

- **List** = ordered with duplicates; **Set** = unique; **Deque** = queue/stack; **Map** = key → value (not a `Collection`).
- Defaults: **`ArrayList`, `HashSet`, `HashMap`, `ArrayDeque`**; the `Linked…` versions keep insertion order, the `Tree…` versions keep sorted order.
- `List.of` & co. are **immutable** and reject `null`.
- Override **`equals` and `hashCode` together** (or use records); keep keys immutable.
- **Comparable** = natural order inside the class; **Comparator** = any order, chainable with `thenComparing` and `reversed`.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
