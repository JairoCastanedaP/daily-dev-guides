# Strings y texto

> **En una frase:** un `String` es una secuencia **inmutable** de caracteres: cada "cambio" crea un String **nuevo**, los literales se comparten en el **pool de Strings**, se comparan con **`equals()`**, y usas **`StringBuilder`** cuando necesitas construir texto paso a paso.

**Cobertura OCP 1Z0-830:** crear y manipular `String` y `StringBuilder`, el pool de Strings, igualdad, métodos comunes, text blocks, reglas de concatenación.

## 1. Crear strings

```java
String name = "Ana";                    // literal ✅ (la forma normal)
String copy = new String("Ana");        // objeto nuevo (casi nunca hace falta)
String empty = "";                      // vacío, pero NO null
String nothing = null;                  // ningún objeto
char[] letters = {'J', 'a', 'v', 'a'};
String fromChars = new String(letters); // "Java"
String number = String.valueOf(42);     // "42"
```

Un `String` es un **objeto** (un tipo de referencia), aunque parezca un primitivo. Por eso tiene métodos: `name.length()`, `name.toUpperCase()`…

## 2. El pool de Strings y la igualdad

![a y b apuntan al mismo objeto "Java" en el pool de Strings; c, creado con new, apunta a un objeto distinto; a == b es true, a == c es false, a.equals(c) es true](string-pool.es.svg)

| Comparación | Compara | Úsala para |
| --- | --- | --- |
| `a == b` | **Referencias**: ¿son el mismo objeto? | Casi nunca con Strings |
| `a.equals(b)` | **Caracteres**, distingue mayúsculas | ✅ Siempre |
| `a.equalsIgnoreCase(b)` | Caracteres, ignorando mayúsculas/minúsculas | Correos, códigos escritos por usuarios |
| `a.compareTo(b)` | Orden alfabético: `< 0`, `0`, `> 0` | Ordenar |

```java
String input = null;
input.equals("yes");        // 💥 NullPointerException
"yes".equals(input);        // ✅ false: pon el literal primero
```

> `intern()` devuelve la versión del pool de un String: `new String("Java").intern() == "Java"` es `true`. Además, `"Ja" + "va" == "Java"` es `true` porque los dos literales se unen **al compilar**.

## 3. Inmutabilidad

![A la izquierda, s.concat("!") crea un objeto "Hi!" nuevo que se pierde mientras s sigue apuntando a "Hi"; a la derecha, sb.append("!") cambia el mismo objeto StringBuilder](immutability.es.svg)

```java
String s = "hi";
s.toUpperCase();            // devuelve "HI"... y el resultado se descarta
System.out.println(s);      // hi
s = s.toUpperCase();        // ✅ quédate con el String nuevo
System.out.println(s);      // HI
```

**¿Por qué inmutables?** Los Strings se comparten (el pool), se usan como llaves de `HashMap` y se pasan a todas partes. Si pudieran cambiar, una parte del programa podría romper otra. Los objetos inmutables además son **seguros entre hilos**.

## 4. Índices: la fuente de errores más común

![El string "Java 21!" con índices 0 a 7; substring(1, 4) resalta "ava"; charAt(8) lanza StringIndexOutOfBoundsException](indexes.es.svg)

| Método | Ejemplo sobre `"Java 21!"` | Resultado |
| --- | --- | --- |
| `length()` | `s.length()` | `8` |
| `charAt(i)` | `s.charAt(5)` | `'2'` |
| `indexOf(x)` / `lastIndexOf(x)` | `s.indexOf('a')` / `s.lastIndexOf('a')` | `1` / `3` |
| `indexOf(x, desde)` | `s.indexOf('a', 2)` | `3` |
| `substring(inicio)` | `s.substring(5)` | `"21!"` |
| `substring(inicio, fin)` | `s.substring(0, 4)` | `"Java"` (fin **excluido**) |
| `contains`, `startsWith`, `endsWith` | `s.startsWith("Ja")` | `true` |

> 🎯 `substring(3, 3)` es `""` (válido). `substring(4, 2)` y cualquier índice `> length()` lanzan `StringIndexOutOfBoundsException`.

## 5. Métodos que debes conocer

| Grupo | Métodos | Nota |
| --- | --- | --- |
| Mayúsculas | `toUpperCase()`, `toLowerCase()` | Devuelven un String nuevo |
| Espacios | `strip()`, `stripLeading()`, `stripTrailing()`, `trim()` | `strip` entiende Unicode; `trim` solo ASCII ≤ espacio |
| Verificaciones | `isEmpty()`, `isBlank()` | `"  ".isEmpty()` → `false`; `"  ".isBlank()` → `true` |
| Reemplazar | `replace('a', 'o')`, `replace("ab", "x")` | Reemplaza **todas** las apariciones |
| Dividir / unir | `split(",")`, `String.join("-", list)` | `split` usa una regex |
| Repetir / líneas | `"ab".repeat(3)`, `text.lines()` | `"ababab"`; un `Stream<String>` |
| Formato | `String.format("%s is %d", name, age)`, `"%.2f".formatted(9.5)` | `%s` texto, `%d` int, `%.2f` 2 decimales, `%n` salto de línea |
| Caracteres | `chars()`, `toCharArray()` | Stream de ints / `char[]` |
| Indentación | `indent(2)`, `stripIndent()`, `translateEscapes()` | `indent` además normaliza los fines de línea |

## 6. Reglas de concatenación

`+` se evalúa de **izquierda a derecha**. En cuanto un operando es String, `+` significa "unir texto":

```java
System.out.println(1 + 2 + "3");      // "33"   (1+2=3, luego 3+"3")
System.out.println("1" + 2 + 3);      // "123"  ("1"+2="12", luego "12"+3)
System.out.println("1" + (2 + 3));    // "15"   (primero los paréntesis)
System.out.println('a' + 'b' + "c");  // "195c" (¡char + char = int 97+98!)
String s = null;
System.out.println("value: " + s);    // "value: null" (sin excepción)
s += "x";                             // "nullx"
```

## 7. StringBuilder: texto mutable

```java
var sb = new StringBuilder();          // vacío, capacidad 16
for (String word : words) {
    sb.append(word).append(", ");      // el mismo objeto crece
}
sb.setLength(sb.length() - 2);         // quita el último ", "
String result = sb.toString();         // conviértelo cuando termines
```

Mira cómo una cadena de llamadas cambia **un solo** objeto:

```widget
{ "type": "flow", "src": "builder-flow.json" }
```

| Método | Efecto | Devuelve |
| --- | --- | --- |
| `append(x)` | Agrega al final (cualquier tipo) | el **mismo** builder |
| `insert(i, x)` | Inserta antes del índice `i` | el mismo builder |
| `delete(inicio, fin)` / `deleteCharAt(i)` | Borra (fin excluido) | el mismo builder |
| `replace(inicio, fin, str)` | Reemplaza un rango (¡≠ String.replace!) | el mismo builder |
| `reverse()` | Invierte el contenido | el mismo builder |
| `setCharAt(i, c)`, `setLength(n)` | Cambia un carácter / recorta | `void` |
| `charAt`, `indexOf`, `length`, `substring` | Igual que en String | `substring` devuelve un **String** |

> 🎯 `StringBuilder` **no** sobrescribe `equals()`: `new StringBuilder("a").equals(new StringBuilder("a"))` es `false`. Compara con `toString().equals(...)` o `compareTo(...) == 0`.

## 8. Text blocks (Java 15+)

```java
String json = """
    {
      "id": 42,
      "name": "Ana"
    }
    """;
```

- Empieza con `"""` **seguido de un salto de línea** (`"""{` en la misma línea no compila).
- Los **espacios incidentales** (la indentación común a todas las líneas, incluido el `"""` de cierre) se eliminan.
- Si el `"""` de cierre está en su propia línea, el texto **termina con `\n`**; ponlo justo después del último carácter para evitarlo.
- Escapes: `\` al final de una línea = **sin salto de línea**; `\s` = un espacio que se conserva; `\"""` para escribir tres comillas.

## 🎯 Trampas del examen OCP

| Trampa | Cuidado |
| --- | --- |
| `s.toUpperCase();` sin reasignar | `s` no cambia |
| `==` entre Strings | `true` solo para el mismo objeto (literales, constantes de compilación) |
| `substring(inicio, fin)` | `fin` está **excluido**; longitud = `fin - inicio` |
| `1 + 2 + "3"` vs `"1" + 2 + 3` | `"33"` vs `"123"` |
| `'a' + 'b'` | `195` (¡un `int`!) |
| `StringBuilder.equals` | compara referencias |
| `sb.substring(...)` | devuelve un String y **no** cambia `sb` |
| `String.replace` vs `StringBuilder.replace` | `(viejo, nuevo)` vs `(inicio, fin, str)` |
| `isEmpty` vs `isBlank`, `trim` vs `strip` | blank = solo espacios; strip = Unicode |
| Apertura de text block | `"""` debe ir seguido de un salto de línea |

## Puntos clave

- Los Strings son **inmutables**: los métodos devuelven Strings **nuevos**; reasigna para conservarlos.
- Compara con **`equals()`** (el literal primero para evitar problemas con `null`), no con `==`.
- Los índices empiezan en **0**; los rangos son **[inicio, fin)**.
- `+` va de izquierda a derecha; en cuanto hay un String, concatena.
- Usa **`StringBuilder`** para construir texto en ciclos; cambia el **mismo** objeto.
- **Text blocks** (`"""`) para texto de varias líneas como JSON o SQL.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
