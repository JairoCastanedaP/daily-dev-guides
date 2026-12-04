# Variables y tipos de datos

> **En una frase:** una **variable** es una caja con nombre y con un **tipo**; Java tiene **8 tipos primitivos** que guardan el valor directamente, y **tipos de referencia** que guardan una flecha hacia un objeto. El tipo decide qué puede guardar la caja, qué tan grande es y qué operaciones se permiten.

**Cobertura OCP 1Z0-830:** primitivos y wrappers, literales, `var`, alcance e inicialización, operadores y precedencia, promoción numérica y casting.

## 1. ¿Qué es una variable?

Piensa en una variable como una **caja con etiqueta**:

```java
int age = 30;
//  │    │    └── el valor que pones adentro
//  │    └─────── el nombre (la etiqueta de la caja)
//  └──────────── el tipo (qué clase de caja)
```

| Paso | Código | Significado |
| --- | --- | --- |
| **Declarar** | `int age;` | Crear la caja (tipo + nombre) |
| **Inicializar** | `age = 30;` | Poner el primer valor |
| **Ambos a la vez** | `int age = 30;` | La forma más común |
| **Reasignar** | `age = 31;` | Reemplazar el valor |
| **Constante** | `final int MAX = 100;` | No se puede reasignar después del primer valor |

Java es **de tipado estático**: el tipo queda fijo cuando declaras la variable. `age = "thirty";` es un **error de compilación**, no una sorpresa en ejecución.

## 2. Los 8 tipos primitivos

![Los ocho tipos primitivos: byte, short, int, long, float, double, char y boolean, con su tamaño, valor por defecto y rango](primitives.es.svg)

| Tipo | Úsalo para | Ejemplo de literal |
| --- | --- | --- |
| `int` | El tipo **por defecto** para enteros | `42`, `-7`, `1_000_000` |
| `long` | Enteros muy grandes (ids, timestamps) | `3_000_000_000L` ← la `L` es obligatoria |
| `double` | El tipo **por defecto** para decimales | `3.14`, `1e3` (= 1000.0) |
| `float` | Decimales cuando importa la memoria (raro) | `3.14f` ← la `f` es obligatoria |
| `boolean` | Sí / no | `true`, `false` (nunca `0`/`1`) |
| `char` | Un carácter (Unicode) | `'A'`, `'\n'`, `'A'` |
| `byte`, `short` | Enteros pequeños, datos binarios | `(byte) 10` |

**Literales numéricos en otras bases y con guiones bajos:**

```java
int million = 1_000_000;      // guiones bajos para legibilidad ✅
int hex     = 0xFF;           // 255  (hexadecimal)
int octal   = 017;            // 15   (octal: ¡cero al inicio!)
int binary  = 0b1010;         // 10   (binario)

int bad1 = _1000;             // ❌ eso es un identificador, no un número
int bad2 = 1000_;             // ❌ no puede terminar en _
double bad3 = 1_.5;           // ❌ no junto al punto decimal
```

> ⚠ **Nunca uses `double` ni `float` para dinero:** `0.1 + 0.2` da `0.30000000000000004`. Usa `BigDecimal`.

## 3. Primitivos vs. referencias: ¿dónde viven?

![El stack guarda valores primitivos y flechas; el heap guarda el String, el arreglo de int y el objeto Person; p1 y p2 apuntan al mismo Person](memory.es.svg)

- Una variable **primitiva** guarda **el valor mismo**: `int a = 5; int b = a;` copia el 5. Cambiar `b` no cambia `a`.
- Una variable de **referencia** (todo lo que no sea uno de los 8 primitivos: `String`, arreglos, tus clases…) guarda una **flecha** hacia un objeto. `Person p2 = p1;` copia la flecha: **un objeto, dos nombres**. Cambiar `p2.age` cambia lo que ve `p1`.
- Una referencia puede ser `null` (no apunta a nada). Llamar un método sobre ella lanza `NullPointerException`. Un primitivo **nunca** puede ser `null`.

## 4. Clases wrapper y autoboxing

Cada primitivo tiene una **clase wrapper** para poder usarlo donde se necesita un objeto (colecciones, genéricos, `null`):

| Primitivo | Wrapper | | Primitivo | Wrapper |
| --- | --- | --- | --- | --- |
| `int` | `Integer` | | `char` | `Character` |
| `long` | `Long` | | `boolean` | `Boolean` |
| `double` | `Double` | | `byte`, `short`, `float` | `Byte`, `Short`, `Float` |

```java
Integer boxed = 42;               // autoboxing: int → Integer
int unboxed = boxed;              // unboxing:  Integer → int
List<Integer> list = List.of(1, 2, 3);   // List<int> NO existe

Integer nothing = null;
int boom = nothing;               // 💥 NullPointerException al hacer unboxing

int n = Integer.parseInt("123");  // String → int
Integer v = Integer.valueOf("123");   // String → Integer
```

> 🎯 **Compara los wrappers con `equals()`**, nunca con `==`. `==` compara flechas, e `Integer` solo guarda en caché de **-128 a 127**.

## 5. `var`: inferencia de tipos locales

```java
var name = "Ana";                         // String
var total = 0L;                           // long
var orders = new ArrayList<Order>();      // ArrayList<Order>

for (var order : orders) { … }            // ✅ también en ciclos
```

| ✅ Permitido | ❌ No permitido |
| --- | --- |
| Variables locales **con** inicializador | `var x;` (sin inicializador) |
| Ciclos `for` y `for` mejorado | `var y = null;` (no hay tipo que inferir) |
| try-with-resources | Campos, parámetros de métodos, tipos de retorno |
| Parámetros de lambdas `(var a, var b) -> …` | `var a = 1, b = 2;` (varias declaraciones) |
| | `var arr = {1, 2};` (inicializador de arreglo sin `new int[]`) |

`var` **no es una palabra reservada**, es un *nombre de tipo reservado*: `int var = 5;` compila (pero por favor no lo hagas). El tipo sigue siendo **estático**: `var x = 5; x = "hi";` no compila.

## 6. Alcance y valores por defecto

```java
public class Counter {
    static int instances;        // campo estático  → por defecto 0
    String label;                // campo de instancia → por defecto null
    boolean active;              // campo de instancia → por defecto false

    void count() {
        int local;               // variable local → SIN valor por defecto
        // System.out.println(local);   ❌ error de compilación: podría no estar inicializada
        if (active) {
            int inside = 1;      // solo vive dentro de estas llaves
        }
        // inside = 2;           ❌ fuera de alcance
    }
}
```

| Tipo de variable | Valor por defecto | Vive hasta |
| --- | --- | --- |
| **Local** (dentro de un método o bloque) | ❌ ninguno: debe asignarse antes de usarse | El final de su bloque `}` |
| **Campo de instancia** | `0`, `0.0`, `false`, `'\u0000'`, `null` | Que el objeto sea recolectado |
| **Campo estático** | Igual que los de instancia | Que termine el programa (se descarga la clase) |

## 7. Operadores

| Grupo (mayor prioridad primero) | Operadores |
| --- | --- |
| Post-incremento / decremento | `x++`, `x--` |
| Pre-incremento, unarios | `++x`, `--x`, `+x`, `-x`, `!b` |
| Cast | `(int) x` |
| Multiplicativos | `*`, `/`, `%` |
| Aditivos | `+`, `-` |
| Relacionales | `<`, `>`, `<=`, `>=`, `instanceof` |
| Igualdad | `==`, `!=` |
| Lógicos | `&`, `^`, `\|`, luego los de cortocircuito `&&`, `\|\|` |
| Ternario | `cond ? a : b` |
| Asignación | `=`, `+=`, `-=`, `*=`, `/=`, `%=` |

**División entera y residuo:**

```java
7 / 2      // 3     (int / int = int: los decimales se DESCARTAN, no se redondean)
7 % 2      // 1     (residuo: ideal para saber si es par o impar)
-7 / 2     // -3    (trunca hacia cero)
7.0 / 2    // 3.5   (un double vuelve double toda la operación)
```

**`x++` vs `++x`** (un favorito del examen):

```widget
{ "type": "flow", "src": "increment-flow.json" }
```

**Cortocircuito:** con `&&` y `||` el lado derecho puede **no ejecutarse**:

```java
int count = 0;
boolean ok = (count > 0) && (++count > 0);   // lado derecho omitido: count sigue en 0
boolean ok2 = (count > 0) & (++count > 0);   // & siempre evalúa ambos: count = 1
```

## 8. Conversiones: ampliación, reducción y promoción

![La ampliación va automáticamente de byte a short, int, long, float y double, y de char a int; la reducción necesita un cast: (int) 9.99 es 9 y (byte) 200 es -56](conversions.es.svg)

**Reglas de promoción numérica** (memoriza estas cuatro):

1. Si un operando es `double` → todo se vuelve `double`. Si no, `float` → `float`. Si no, `long` → `long`.
2. `byte`, `short` y `char` **siempre se promueven a `int`** en la aritmética, incluso `byte + byte`.
3. El resultado tiene el tipo de los operandos promovidos.
4. La asignación compuesta (`+=`, `-=`…) incluye un **cast oculto** al tipo de la variable.

```java
byte a = 10, b = 20;
byte c = a + b;          // ❌ a + b es un int
byte d = (byte) (a + b); // ✅ cast explícito
a += b;                  // ✅ la asignación compuesta hace el cast por ti

int i = 'A' + 1;         // 66: el char se promueve a int
char next = (char) i;    // 'B'
```

## 🎯 Trampas del examen OCP

| Trampa | ❌ / sorpresa | ✅ / correcto |
| --- | --- | --- |
| Literal decimal en un float | `float f = 2.5;` | `float f = 2.5f;` |
| Literal grande en un long | `long l = 3000000000;` | `long l = 3_000_000_000L;` |
| División entera | `double r = 5 / 2;` → `2.0` | `5.0 / 2` → `2.5` |
| Aritmética con byte | `byte c = a + b;` | `byte c = (byte) (a + b);` o `a += b` |
| Local sin inicializar | `int x; print(x);` | Inicialízala primero |
| `var` sin valor | `var x;` / `var y = null;` | `var x = 0;` |
| Comparar wrappers | `Integer a=1000, b=1000; a == b` → `false` | `a.equals(b)` |
| Unboxing de `null` | `int n = (Integer) null;` → NPE | Verifica `null` primero |
| Desbordamiento | `Integer.MAX_VALUE + 1` → negativo, sin excepción | `long` o `Math.addExact` |
| Literal octal | `int x = 010;` → ¡`8`! | No rellenes números con ceros |
| Asignación vs comparación | `if (x = 5)` no compila para `int` | `if (x == 5)` |

## Puntos clave

- **8 primitivos**: `byte`, `short`, `int`, `long`, `float`, `double`, `char`, `boolean`. Por defecto: `int` y `double`.
- Los primitivos guardan **valores**; las referencias guardan **flechas** a objetos en el heap.
- Usa **wrappers** para colecciones y `null`; compáralos con **`equals()`**.
- `var` = solo variables locales **con** inicializador; el tipo sigue siendo estático.
- **Las locales no tienen valor por defecto**; los campos sí.
- La aritmética con `byte`/`short`/`char` da **`int`**; la reducción necesita un **cast** y puede perder datos.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
