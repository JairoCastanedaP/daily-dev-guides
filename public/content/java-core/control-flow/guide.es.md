# Control de flujo y pattern matching

> **En una frase:** el control de flujo decide **qué** líneas se ejecutan y **cuántas veces**: `if` y `switch` eligen un camino, los ciclos repiten código, `break`/`continue` saltan, y el Java moderno agrega **switch expressions** y **pattern matching** para probar el tipo de un valor y extraer sus datos en un solo paso.

**Cobertura OCP 1Z0-830:** `if`/`else`, el operador ternario, sentencias y expresiones `switch`, `while`, `do-while`, `for`, `for` mejorado, `break`/`continue` con etiquetas, pattern matching para `instanceof` y `switch`, record patterns.

## 1. Tomar decisiones: if / else

```java
int score = 72;

if (score >= 90) {
    grade = "A";
} else if (score >= 70) {      // solo se verifica si la primera condición fue falsa
    grade = "B";
} else {
    grade = "C";
}

String result = score >= 60 ? "pass" : "fail";   // ternario: un if/else compacto que DEVUELVE un valor
```

- La condición debe ser un **`boolean`**: `if (score)` no compila (Java no es C).
- Sin llaves, el `if` controla **solo la siguiente sentencia**. Usa siempre llaves.

```java
if (score > 90)
    System.out.println("Great");
    System.out.println("Bonus!");   // ⚠ SIEMPRE se ejecuta: la indentación engaña
```

## 2. Ciclos

![Cuatro tarjetas: while no imprime nada porque la condición es falsa desde el inicio, do-while imprime 5 una vez, for imprime 0 1 2 y for-each imprime 7 8 9](loops.es.svg)

```java
for (int i = 0; i < 3; i++) { … }        // inicio; condición; paso — las tres son opcionales
for (;;) { … }                           // ciclo infinito (necesita un break)
for (int i = 0, j = 10; i < j; i++, j--) // varias variables del MISMO tipo
for (String name : names) { … }          // for mejorado: arreglos y cualquier Iterable
```

| Ciclo | Verifica la condición | El cuerpo corre al menos | Úsalo cuando |
| --- | --- | --- | --- |
| `while` | **Antes** de cada iteración | 0 veces | No sabes cuántas veces |
| `do-while` | **Después** de cada iteración | **1 vez** | Preguntar al usuario al menos una vez |
| `for` | Antes de cada iteración | 0 veces | Cuentas (índices) |
| `for` mejorado | — | 0 veces | Recorres cada elemento, sin índice |

> ⚠ En un `for` mejorado, la variable del ciclo es una **copia**: `for (int x : arr) x = 0;` no cambia el arreglo. Y no puedes eliminar elementos de una lista mientras la recorres (`ConcurrentModificationException`).

## 3. Saltos: break, continue y etiquetas

| Sentencia | Efecto |
| --- | --- |
| `break` | Sale del ciclo o switch **más cercano** |
| `continue` | Salta a la **siguiente iteración** del ciclo más cercano |
| `break etiqueta` | Sale del ciclo **etiquetado** (incluso desde un ciclo anidado) |
| `continue etiqueta` | Siguiente iteración del ciclo **etiquetado** |
| `return` | Sale de todo el **método** |

Rastrea paso a paso esta pregunta clásica del examen:

```widget
{ "type": "flow", "src": "labels-flow.json" }
```

```java
outer:
for (int i = 1; i <= 3; i++) {
    for (int j = 1; j <= 3; j++) {
        if (i == 3) break outer;
        if (j == 2) continue outer;
        System.out.print(i + "" + j + " ");
    }
}
// Salida: 11 21
```

**El código inalcanzable no compila:**

```java
while (true) { … }            // sin break adentro
System.out.println("done");   // ❌ sentencia inalcanzable

return x;
x++;                          // ❌ sentencia inalcanzable
```

## 4. switch: sentencia vs. expresión

![Izquierda: un switch clásico con dos puntos; con day = 1 imprime Mon y Tue porque case 1 no tiene break. Derecha: un switch expression con flechas devuelve "Mon" y nunca cae al siguiente caso](switch.es.svg)

```java
// Switch EXPRESSION (Java 14+): devuelve un valor
String type = switch (day) {
    case SATURDAY, SUNDAY -> "weekend";          // varias etiquetas en un caso
    case MONDAY -> {
        log("start of the week");
        yield "weekday";                          // yield devuelve desde un bloque
    }
    default -> "weekday";
};                                                // ⚠ punto y coma: es una expresión
```

| | Sentencia clásica (`case X:`) | Forma con flecha (`case X ->`) |
| --- | --- | --- |
| Caída al siguiente caso | ✅ sí, hasta un `break` | ❌ nunca |
| Devuelve un valor | No (salvo usado como expresión) | Sí, como switch expression |
| Debe ser exhaustivo | No (como sentencia) | **Sí**, cuando es una expresión |
| Varios valores | `case 1: case 2:` | `case 1, 2 ->` |

**Tipos permitidos en el selector:** `int`, `short`, `byte`, `char`, sus wrappers, `String` y `enum`. **No** `long`, `float`, `double` ni `boolean`… a menos que uses **pattern matching** (cualquier tipo de referencia).

**Las etiquetas de los casos deben ser constantes de compilación:** literales, variables `final` inicializadas con una constante, o constantes de un enum. Una variable normal no compila.

## 5. Pattern matching para instanceof (Java 16+)

```java
// Antes: verificar y luego hacer cast
if (obj instanceof String) {
    String s = (String) obj;
    System.out.println(s.length());
}

// Ahora: verificar, hacer cast y nombrar en un paso
if (obj instanceof String s) {
    System.out.println(s.length());
}

if (obj instanceof String s && s.length() > 3) { … }   // ✅ aquí s se conoce
if (obj instanceof String s || s.length() > 3) { … }   // ❌ s puede no existir después de ||

if (!(obj instanceof String s)) {
    return;                       // sal temprano…
}
System.out.println(s.length());   // ✅ …así aquí s existe con seguridad (alcance por flujo)
```

## 6. Pattern matching para switch (Java 21)

![Seis valores (150, 7, "hi", Point(1, 2), null, 3.5) van cada uno al primer caso que coincide: Integer con guarda, Integer, String, record pattern Point, case null y default](pattern-switch.es.svg)

```java
record Point(int x, int y) { }

static String describe(Object obj) {
    return switch (obj) {
        case null -> "no value";
        case Integer i when i > 100 -> "big " + i;        // guarda con 'when'
        case Integer i -> "number " + i;
        case String s -> "text of " + s.length();
        case Point(int x, int y) -> "point " + (x + y);   // record pattern: deconstrucción
        default -> "something else";
    };
}
```

| Regla | Detalle |
| --- | --- |
| **El orden importa** | Gana el primer caso que coincide; un caso "dominado" por uno anterior **no compila** |
| **Exhaustivo** | Con `Object` necesitas `default`; con un tipo **sealed**, basta cubrir cada subtipo |
| **`null`** | Sin `case null`, un selector `null` lanza `NullPointerException` (incluso con `default`) |
| **Guardas** | `case Tipo t when condición ->` |
| **Record patterns** | `case Point(var x, var y)`, se pueden anidar |

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| `if (x = 5)` | No compila con `int` (necesita un `boolean`) |
| `if` sin llaves | Solo controla la siguiente sentencia |
| Falta `break` en `case X:` | Cae a los siguientes casos |
| Switch expression sin `default` | No compila salvo que sea exhaustivo (enum/sealed) |
| Falta `;` después de un switch expression | Error de compilación |
| `yield` vs `return` | `yield` da el valor de un bloque del switch; `return` sale del método |
| `long`, `boolean` en un switch clásico | No permitidos |
| Etiqueta de caso no constante | `case myVar:` no compila (salvo constante `final`) |
| `do { } while (cond)` | Corre al menos una vez; necesita `;` al final |
| `break`/`continue` con etiqueta | Afectan al ciclo **etiquetado**, no al más cercano |
| Código después de `while (true)` sin `break` | Inalcanzable → no compila |
| Alcance de la variable de patrón | Existe después de `&&` y después de un `return` temprano, no después de `\|\|` |
| Caso dominado | `case Integer i` antes de `case Integer i when …` no compila |

## Puntos clave

- `if`/`else` y el ternario eligen un camino; las condiciones deben ser **`boolean`**.
- `while` puede correr **0 veces**, `do-while` al menos **una**; `for` para contar, `for` mejorado para cada elemento.
- `break`/`continue` afectan al ciclo más cercano; las **etiquetas** permiten apuntar a un ciclo externo.
- El **switch con flechas** nunca cae al siguiente caso; un **switch expression** devuelve un valor, debe ser **exhaustivo** y usa `yield` en bloques.
- El **pattern matching** prueba el tipo y nombra la variable a la vez; en `switch`, **gana el primer caso que coincide**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
