# Excepciones

> **En una frase:** una **excepción** es un objeto que señala que algo salió mal; **viaja de vuelta** por quienes llamaron hasta que un `catch` la maneja, las excepciones **checked** deben atraparse o declararse, y **`finally`** / **try-with-resources** garantizan que los recursos se liberen pase lo que pase.

**Cobertura OCP 1Z0-830:** la jerarquía de `Throwable`, checked vs. unchecked, `try`/`catch`/`finally`, multi-catch, try-with-resources y excepciones suprimidas, `throw` vs `throws`, excepciones propias, excepciones y sobrescritura.

## 1. ¿Qué es una excepción?

```java
int[] scores = {90, 85};
System.out.println(scores[5]);   // 💥 ArrayIndexOutOfBoundsException: Index 5 out of bounds for length 2
```

Cuando algo sale mal, Java **crea un objeto excepción** (con un mensaje y el **stack trace**) y lo **lanza**. La ejecución normal se detiene, y Java busca código que pueda **manejarla**.

## 2. El árbol genealógico

![Throwable se divide en Error (OutOfMemoryError, StackOverflowError) y Exception; Exception tiene subclases checked como IOException y SQLException, y RuntimeException con unchecked como NullPointerException](hierarchy.es.svg)

| Tipo | Ejemplos | ¿Debes manejarla? | Causa típica |
| --- | --- | --- | --- |
| **Checked** (`Exception`, no runtime) | `IOException`, `SQLException`, `FileNotFoundException` | ✅ **Sí**: atrápala con `catch` o declara `throws` | Algo fuera de tu control (archivos, red) |
| **Unchecked** (`RuntimeException`) | `NullPointerException`, `IllegalArgumentException`, `ArithmeticException`, `ClassCastException`, `IndexOutOfBoundsException`, `NumberFormatException` | ❌ Opcional | Normalmente un **bug** o una entrada inválida |
| **Error** | `OutOfMemoryError`, `StackOverflowError` | ❌ No la atrapes | La JVM está en problemas |

## 3. try / catch / finally

```java
try {
    String text = Files.readString(Path.of("orders.csv"));   // puede lanzar IOException
    process(text);
} catch (NoSuchFileException e) {          // la más ESPECÍFICA primero
    System.out.println("File not found: " + e.getMessage());
} catch (IOException e) {                  // luego la más general
    System.out.println("Could not read the file");
} finally {
    System.out.println("Always runs");     // limpieza
}
```

![Tres carriles: sin excepción va try, finally, continúa; excepción atrapada va try, catch, finally, continúa; excepción no atrapada va try, finally y luego se propaga](try-paths.es.svg)

**Reglas:**
- Un `try` necesita al menos un `catch` **o** un `finally` (o recursos).
- Los bloques catch van de **específico a general**; uno general antes de uno específico = **código inalcanzable** = error de compilación.
- No puedes atrapar una excepción **checked** que el `try` nunca puede lanzar (`catch (IOException e)` alrededor de `int x = 1;` no compila). `Exception` y las unchecked siempre se permiten.
- **Multi-catch:** `catch (NumberFormatException | NullPointerException e)`. Los tipos no pueden ser padre/hijo, y `e` es implícitamente `final`.

## 4. Cómo viajan las excepciones

![validate() lanza una IllegalArgumentException; placeOrder() no tiene try/catch, así que su marco se quita; main() la atrapa](propagation.es.svg)

```java
public static void main(String[] args) {
    try {
        placeOrder(cmd);
    } catch (IllegalArgumentException e) {
        System.out.println("Invalid order: " + e.getMessage());
    }
}
static void placeOrder(Command cmd) { validate(cmd); save(cmd); }   // save() nunca corre
static void validate(Command cmd) {
    if (cmd.qty() <= 0) throw new IllegalArgumentException("qty must be positive");
}
```

## 5. throw vs. throws

| Palabra | Dónde | Significado |
| --- | --- | --- |
| `throw` | Dentro del cuerpo de un método | **Lanza** un objeto excepción ahora: `throw new IllegalStateException("closed");` |
| `throws` | En la firma del método | **Declara** que el método puede lanzar estas excepciones (checked): `void read() throws IOException` |

```java
// Manejar O declarar: el compilador obliga a una de las dos con las excepciones checked
void loadA() { try { Files.readString(path); } catch (IOException e) { … } }   // manejar
void loadB() throws IOException { Files.readString(path); }                    // declarar: decide quien llama
```

## 6. try-with-resources

```java
try (var reader = Files.newBufferedReader(path);          // AutoCloseable
     var writer = Files.newBufferedWriter(output)) {
    writer.write(reader.readLine());
} catch (IOException e) {
    log.error("Copy failed", e);
}                                                           // ambos se cierran solos, incluso si hay error
```

```widget
{ "type": "flow", "src": "twr-flow.json" }
```

- Los recursos se cierran en orden **inverso**, **antes** de `catch` y `finally`.
- Si `close()` lanza una excepción mientras otra ya está en vuelo, la segunda queda **suprimida**: `e.getSuppressed()`.
- Los recursos deben implementar **`AutoCloseable`**. Desde Java 9 puedes usar una variable efectivamente final: `try (conn) { … }`.
- Las variables de recurso son implícitamente **final** y solo son visibles dentro del bloque `try`.

## 7. Excepciones propias

```java
public class OrderNotFoundException extends RuntimeException {
    public OrderNotFoundException(long id) {
        super("Order " + id + " not found");
    }
    public OrderNotFoundException(long id, Throwable cause) {
        super("Order " + id + " not found", cause);      // ¡conserva la causa original!
    }
}
```

| Extiende | Cuándo |
| --- | --- |
| `RuntimeException` | La mayoría de errores de negocio (quien llama casi nunca puede recuperarse) — la opción común |
| `Exception` | Quieres **obligar** a quien llama a manejarla |
| `Error` / `Throwable` | ❌ Nunca |

**Métodos útiles:** `getMessage()`, `getCause()`, `printStackTrace()`, `getSuppressed()`, `getStackTrace()`.

## 8. Excepciones y sobrescritura

Un método que sobrescribe puede lanzar **las mismas, menos o más específicas** excepciones checked, o **ninguna**. **Nunca** puede agregar excepciones checked nuevas o más amplias. Las unchecked siempre se permiten.

```java
class Reader     { void read() throws IOException { … } }
class FileReader extends Reader {
    @Override void read() throws FileNotFoundException { … }  // ✅ más específica
    // @Override void read() throws Exception { … }          ❌ más amplia
}
```

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| `catch` general antes de uno específico | Inalcanzable → error de compilación |
| Atrapar una checked que no se puede lanzar | Error de compilación (`Exception` sí se permite) |
| Multi-catch con tipos relacionados | `FileNotFoundException \| IOException` → error de compilación |
| Reasignar `e` en un multi-catch | No permitido (implícitamente final) |
| `return` en `finally` | Reemplaza el return del `try` y se traga las excepciones |
| Excepción lanzada en `catch` o `finally` | Reemplaza a la original (salvo que try-with-resources la suprima) |
| Orden de cierre en try-with-resources | **Inverso**, antes de `catch`/`finally` |
| `throw` vs `throws` | Sentencia vs declaración |
| Sobrescritura y excepciones checked | Solo más específicas o ninguna |
| Excepción checked no atrapada en `main` | Debe declararse: `main(...) throws Exception` |
| `NumberFormatException` | Unchecked (extiende `IllegalArgumentException`) |

## Puntos clave

- Las excepciones son objetos que **viajan de vuelta por quienes llamaron** hasta que se atrapan.
- **Checked** = manejar o declarar; **unchecked** (`RuntimeException`) = suelen ser bugs; **Error** = no atrapar.
- Atrapa lo **específico antes que lo general**; `finally` siempre corre.
- Prefiere **try-with-resources** para todo lo que se cierra: cierre en orden inverso, excepciones suprimidas.
- Las excepciones propias suelen extender `RuntimeException` y **conservan la causa**.
- **Nunca te tragues** una excepción con un `catch` vacío.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
