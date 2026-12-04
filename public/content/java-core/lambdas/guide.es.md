# Lambdas e interfaces funcionales

> **En una frase:** una **lambda** es un bloque corto de comportamiento (`x -> x * 2`) que puedes pasar como un valor; siempre implementa una **interfaz funcional** (una interfaz con exactamente un método abstracto), y cuando solo llama a un método existente puedes escribirla como **referencia a método** (`String::length`).

**Cobertura OCP 1Z0-830:** sintaxis de lambdas, interfaces funcionales y `@FunctionalInterface`, el paquete `java.util.function` (incluidas las versiones primitivas), referencias a métodos, variables efectivamente final, composición de funciones.

## 1. ¿Por qué lambdas?

![La misma comparación escrita como clase anónima de 6 líneas, luego como la lambda (a, b) -› a.compareTo(b), y luego como la referencia a método String::compareTo](evolution.es.svg)

Muchos métodos necesitan **comportamiento** como parámetro: *cómo* ordenar, *qué* elementos conservar, *qué* hacer con cada uno. Antes de Java 8 tenías que envolver ese comportamiento en un objeto (una clase anónima). Las lambdas te permiten pasar **solo el comportamiento**.

## 2. Sintaxis de las lambdas

```java
// (parámetros) -> cuerpo
() -> "hello"                                  // sin parámetros
x -> x * 2                                     // un parámetro: paréntesis opcionales
(x, y) -> x + y                                // varios parámetros
(String s) -> s.length()                       // tipos explícitos
(var a, var b) -> a + b                        // var (Java 11), todos o ninguno
(a, b) -> {                                    // cuerpo de bloque: necesita return y ;
    int sum = a + b;
    return sum * 2;
}
```

| Regla | ✅ | ❌ |
| --- | --- | --- |
| Paréntesis | `x -> …` con un parámetro sin tipo | `String x -> …` (los tipos necesitan paréntesis) |
| Mezclar estilos | `(int a, int b)` o `(var a, var b)` o `(a, b)` | `(var a, b)`, `(int a, b)` |
| Cuerpo de expresión | `x -> x * 2` (return implícito) | `x -> return x * 2;` |
| Cuerpo de bloque | `x -> { return x * 2; }` | `x -> { x * 2 }` (no es una sentencia) |
| Nombres de parámetros | Nombres nuevos | Reusar el nombre de una variable local en el mismo alcance |

## 3. Interfaces funcionales

Una lambda no tiene tipo propio: toma el tipo de la **interfaz funcional** a la que se asigna. Sigue al compilador paso a paso:

```widget
{ "type": "flow", "src": "lambda-flow.json" }
```

![Supplier da un valor, Consumer usa un valor, Function transforma T en R, Predicate responde sí o no; cada una con su método y un ejemplo](functional-interfaces.es.svg)

| Interfaz | Método | Forma | Ejemplo |
| --- | --- | --- | --- |
| `Supplier<T>` | `T get()` | `() → T` | `() -> LocalDate.now()` |
| `Consumer<T>` | `void accept(T)` | `T → void` | `s -> System.out.println(s)` |
| `BiConsumer<T, U>` | `void accept(T, U)` | `(T, U) → void` | `(k, v) -> map.put(k, v)` |
| `Function<T, R>` | `R apply(T)` | `T → R` | `s -> s.length()` |
| `BiFunction<T, U, R>` | `R apply(T, U)` | `(T, U) → R` | `(a, b) -> a + b` |
| `UnaryOperator<T>` | `T apply(T)` | `T → T` | `s -> s.toUpperCase()` |
| `BinaryOperator<T>` | `T apply(T, T)` | `(T, T) → T` | `Integer::sum` |
| `Predicate<T>` | `boolean test(T)` | `T → boolean` | `s -> s.isBlank()` |
| `BiPredicate<T, U>` | `boolean test(T, U)` | `(T, U) → boolean` | `String::startsWith` |

Las **versiones primitivas** evitan el boxing: `IntPredicate`, `IntFunction<R>`, `ToIntFunction<T>`, `IntUnaryOperator`, `IntSupplier` (`getAsInt()`), `BooleanSupplier` (`getAsBoolean()`)… y lo mismo para `long` y `double`.

**Las tuyas:**

```java
@FunctionalInterface                        // el compilador verifica: exactamente un método abstracto
interface PriceRule {
    BigDecimal apply(BigDecimal price);
}
PriceRule blackFriday = p -> p.multiply(new BigDecimal("0.7"));
```

## 4. Componer funciones

```java
Predicate<String> notBlank = s -> !s.isBlank();
Predicate<String> shortWord = s -> s.length() < 5;
notBlank.and(shortWord).test("java");        // true
notBlank.or(shortWord).negate();              // no (a o b)
Predicate.not(String::isBlank);               // Java 11

Function<Integer, Integer> plusOne = x -> x + 1;
Function<Integer, Integer> times2 = x -> x * 2;
plusOne.andThen(times2).apply(5);             // (5 + 1) * 2 = 12
plusOne.compose(times2).apply(5);             // (5 * 2) + 1 = 11
Function.identity();                          // x -> x

Consumer<String> log = s -> System.out.println("log " + s);
log.andThen(s -> System.out.println("audit " + s)).accept("paid");
```

## 5. Referencias a métodos

![Método estático Integer::parseInt, método de un objeto específico System.out::println, método de cualquier objeto String::toUpperCase y constructor ArrayList::new, cada una junto a su lambda equivalente](method-refs.es.svg)

```java
Function<String, Integer> parse = Integer::parseInt;          // estático
Consumer<String> print = System.out::println;                 // objeto específico (bound)
Function<String, String> upper = String::toUpperCase;         // cualquier objeto (unbound)
BiPredicate<String, String> starts = String::startsWith;      // unbound con 2 parámetros: (s, p) -> s.startsWith(p)
Supplier<List<String>> newList = ArrayList::new;              // constructor
Function<Integer, int[]> newArray = int[]::new;               // constructor de arreglo
```

## 6. Variables dentro de las lambdas

```java
int minLength = 3;                                   // efectivamente final: nunca se reasigna
Predicate<String> longEnough = s -> s.length() >= minLength;   // ✅

int counter = 0;
names.forEach(n -> counter++);                       // ❌ counter se modifica
```

- Las variables locales usadas en una lambda deben ser **final o efectivamente final** (no reasignadas en ningún lugar, ni antes ni después).
- Los **campos** (de instancia o estáticos) se pueden leer y modificar.
- Los parámetros de la lambda no pueden **redeclarar** una variable local que ya está en alcance: `String s = ""; Predicate<String> p = s -> true;` ❌

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| `x -> { x * 2 }` | Un bloque necesita una sentencia: `{ return x * 2; }` |
| `x -> return x;` | `return` necesita llaves |
| `(var a, b) -> …` | No se puede mezclar `var` con parámetros sin tipo o con tipo |
| `String s -> …` | Los parámetros con tipo necesitan paréntesis |
| Variable local capturada y modificada | No es efectivamente final → error de compilación |
| Parámetro de lambda con el mismo nombre que una local | Error de compilación |
| `var f = () -> 1;` | Sin tipo destino → error de compilación |
| Interfaz con 2 métodos abstractos | No es funcional: no puede ser destino de una lambda |
| `Supplier.get()` vs `IntSupplier.getAsInt()` vs `BooleanSupplier.getAsBoolean()` | Nombres de método distintos |
| `andThen` vs `compose` | `andThen` = este primero; `compose` = el argumento primero |
| `String::startsWith` | Referencia unbound con dos parámetros: `BiPredicate` |

## Puntos clave

- Una **lambda** = parámetros `->` cuerpo; los cuerpos de expresión devuelven implícitamente, los de bloque necesitan `return`.
- Siempre implementa una **interfaz funcional** (un método abstracto), inferida del **tipo destino**.
- Conoce las cuatro grandes: **Supplier, Consumer, Function, Predicate** (+ Bi…, Unary/BinaryOperator, versiones primitivas).
- Las **referencias a métodos** (`Tipo::metodo`, `obj::metodo`, `Tipo::new`) reemplazan lambdas que solo llaman un método.
- Las variables locales capturadas deben ser **efectivamente final**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
