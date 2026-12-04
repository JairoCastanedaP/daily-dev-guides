# Genéricos

> **En una frase:** los genéricos te permiten escribir una clase o un método **una vez** con un **parámetro de tipo** (`<T>`) y usarlo con muchos tipos, mientras el **compilador** verifica que nunca los mezcles; en ejecución la información de tipos se **borra**.

**Cobertura OCP 1Z0-830:** clases, interfaces y métodos genéricos; el operador diamante; parámetros de tipo con límites; comodines (`?`, `? extends`, `? super`); borrado de tipos y sus limitaciones; tipos raw.

## 1. ¿Por qué genéricos?

![Izquierda: una List raw acepta "Ana" y 42, y el cast falla en ejecución con ClassCastException. Derecha: una List‹String› rechaza 42 al compilar y no necesita cast](why-generics.es.svg)

Los genéricos te dan tres cosas: **seguridad de tipos** (errores al compilar), **sin casts**, y **código reutilizable** (una `List`, un `Optional`, un `Repository` para cada tipo).

## 2. Leer la sintaxis

![public class Box‹T› declara un parámetro de tipo; Box‹String› pasa un argumento de tipo y ‹› lo infiere; static ‹T extends Comparable‹T›› T max(List‹T›) es un método genérico con un límite](syntax.es.svg)

```java
public class Box<T> {                 // T es un PARÁMETRO DE TIPO: un marcador
    private T content;
    public void put(T item) { content = item; }
    public T get() { return content; }
}

Box<String> words = new Box<>();      // String es el ARGUMENTO DE TIPO; <> = diamante (inferido)
words.put("hello");
String w = words.get();               // sin cast
// words.put(42);                     ❌ error de compilación

public record Pair<K, V>(K key, V value) { }       // varios parámetros de tipo
var entry = new Pair<>("age", 30);                  // Pair<String, Integer>
```

Los **métodos genéricos** declaran su propio parámetro de tipo **antes del tipo de retorno**:

```java
public static <T> T firstOrDefault(List<T> list, T fallback) {
    return list.isEmpty() ? fallback : list.get(0);
}

String s = firstOrDefault(names, "none");      // T inferido como String
Integer n = Util.<Integer>firstOrDefault(nums, 0);   // explícito (casi nunca hace falta)
```

| Letra | Convención |
| --- | --- |
| `T`, `U` | Tipo |
| `E` | Elemento (colecciones) |
| `K`, `V` | Llave, valor (mapas) |
| `R` | Resultado (funciones) |

## 3. Parámetros de tipo con límites

```java
// T debe ser un Number (o una subclase): así podemos llamar doubleValue()
public static <T extends Number> double sum(List<T> values) {
    double total = 0;
    for (T v : values) total += v.doubleValue();
    return total;
}

// T debe poder compararse consigo mismo: así podemos llamar compareTo()
public static <T extends Comparable<T>> T max(List<T> list) { … }

// Varios límites: una clase (primero) + interfaces, unidos con &
public static <T extends Number & Comparable<T>> T clamp(T value, T min, T max) { … }
```

> En un límite, `extends` significa "es un subtipo de", tanto para **clases como interfaces**. En un límite no existe `implements`.

## 4. Los genéricos son invariantes

```java
List<Integer> ints = new ArrayList<>();
List<Number> nums = ints;          // ❌ no compila
nums.add(3.14);                    // …porque si no, esto pondría un Double en una lista de Integers
```

`Integer` **es un** `Number`, pero `List<Integer>` **no es una** `List<Number>`. Los comodines resuelven esto.

## 5. Comodines (wildcards)

![Un árbol de tipos: Object, Number, Integer y Double. List‹? extends Number› acepta listas de Number, Integer y Double y permite leer; List‹? super Integer› acepta listas de Integer, Number y Object y permite agregar Integers. PECS: Producer Extends, Consumer Super](wildcards.es.svg)

| Comodín | Acepta | Leer | Agregar | Úsalo cuando la lista… |
| --- | --- | --- | --- | --- |
| `List<?>` | Cualquier lista | como `Object` | ❌ (solo `null`) | Solo necesita tamaño, imprimir… |
| `List<? extends Number>` | `List<Number>`, `List<Integer>`, `List<Double>` | como `Number` ✅ | ❌ | **Produce** valores que lees |
| `List<? super Integer>` | `List<Integer>`, `List<Number>`, `List<Object>` | solo como `Object` | `Integer` ✅ | **Consume** valores que agregas |

```java
static double total(List<? extends Number> values) { … }          // productor: lee
static void fillWithZeros(List<? super Integer> target, int n) {  // consumidor: agrega
    for (int i = 0; i < n; i++) target.add(0);
}
// Collections.copy(List<? super T> dest, List<? extends T> src)  ← PECS en el JDK
```

## 6. Borrado de tipos (type erasure)

```widget
{ "type": "flow", "src": "erasure-flow.json" }
```

| ❌ No es posible (porque T se borra) | ✅ Alternativa |
| --- | --- |
| `new T()` | Pasa un `Supplier<T>` o un `Class<T>` |
| `new T[10]`, `new List<String>[10]` | Usa una `List<T>` |
| `obj instanceof List<String>` | `obj instanceof List<?>` |
| `static T field;` | Los parámetros de tipo pertenecen a las instancias |
| `List<int>` | `List<Integer>` |
| Sobrecargar `m(List<String>)` y `m(List<Integer>)` | Nombres de método distintos |

## 7. Tipos raw: no

```java
List raw = new ArrayList();          // ⚠ tipo raw: advertencia del compilador "unchecked"
raw.add("text");
raw.add(42);                         // ningún error… hasta que alguien hace cast
```

Los tipos raw existen solo por compatibilidad con código anterior a Java 5. Indica siempre el argumento de tipo.

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| `List<int>` | No se permiten primitivos: usa wrappers |
| `List<Number> n = new ArrayList<Integer>();` | No compila (invarianza) |
| `List<? extends Number>.add(5)` | No compila (solo `null`) |
| `List<? super Integer>.get(0)` | Devuelve `Object` |
| Sintaxis de método genérico | `<T>` va **antes** del tipo de retorno |
| `<T implements Comparable>` | Los límites siempre usan `extends` |
| `new T()`, `new T[]`, `instanceof List<String>` | No permitidos (borrado) |
| Sobrecargas que solo difieren en argumentos de tipo | Chocan después del borrado |
| `var list = new ArrayList<>();` | Infiere `ArrayList<Object>` |
| Método estático usando el `T` de la clase | No compila: declara su propio `<T>` |
| `List<?>` vs `List<Object>` | `List<?>` acepta cualquier lista; `List<Object>` solo una `List<Object>` |

## Puntos clave

- Genéricos = **seguridad de tipos + sin casts + reutilización**.
- Un **parámetro de tipo** (`T`) se declara en la clase o **antes del tipo de retorno** de un método.
- Los límites (`<T extends X>`) permiten llamar los métodos de `X` sobre `T`.
- Los genéricos son **invariantes**: usa `? extends` para **leer** (productor) y `? super` para **agregar** (consumidor). **PECS**.
- Los tipos genéricos se **borran** después de compilar: no hay `new T()` ni `instanceof List<String>`.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
