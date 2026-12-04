# Records, enums y clases sealed

> **En una frase:** los **records** son clases de datos inmutables en una línea, los **enums** son una lista fija de objetos con nombre, y los tipos **sealed** cierran una jerarquía a una lista conocida de subtipos; junto con el pattern matching permiten que el **compilador verifique** que manejaste todos los casos.

**Cobertura OCP 1Z0-830:** declarar records (componentes, accesores, constructores canónico y compacto, restricciones), enums (constantes, campos, constructores, métodos, `values`/`valueOf`/`ordinal`, enums en `switch`), clases e interfaces sealed (`permits`, `final`/`sealed`/`non-sealed`), `switch` exhaustivo.

## 1. Records: datos sin código repetitivo

![La línea record Point(int x, int y) { } se expande en campos private final, un constructor canónico, los accesores x() y y(), y equals, hashCode y toString](record.es.svg)

```java
public record Point(int x, int y) { }

var p = new Point(1, 2);
p.x();                          // 1   ← accesor: sin "get"
p.toString();                   // "Point[x=1, y=2]"
p.equals(new Point(1, 2));      // true  ← se compara por VALOR
// p.x = 5;                     ❌ los campos son private final
```

**Puedes agregar:** métodos, campos y métodos estáticos, más constructores (que llamen al canónico con `this(...)`), interfaces implementadas, y un **constructor compacto** para validar:

```java
public record Money(BigDecimal amount, String currency) {

    public Money {                                   // constructor compacto: sin lista de parámetros
        if (amount.signum() < 0) throw new IllegalArgumentException("negative amount");
        currency = currency.toUpperCase();           // reasigna el PARÁMETRO, no this.currency
    }                                                // aquí los campos se asignan automáticamente

    public Money(BigDecimal amount) { this(amount, "USD"); }      // constructor extra
    public Money plus(Money other) { return new Money(amount.add(other.amount), currency); }
    public static Money zero() { return new Money(BigDecimal.ZERO); }
}
```

```widget
{ "type": "flow", "src": "compact-flow.json" }
```

| ✅ Un record puede | ❌ Un record no puede |
| --- | --- |
| Implementar interfaces | Extender una clase (ya extiende `java.lang.Record`) |
| Tener campos y métodos estáticos | Declarar campos de **instancia** extra |
| Sobrescribir accesores, `equals`, `toString` | Ser extendido (es implícitamente `final`) |
| Ser genérico: `record Pair<A, B>(A first, B second)` | Tener setters que cambien los componentes |
| Ser anidado (implícitamente `static`) o local | Ser `abstract` |

> ⚠ Los records son inmutables **superficialmente**: `record Team(List<String> members)` aún deja que alguien llame `team.members().add(...)`. Copia de forma defensiva: `members = List.copyOf(members);` en el constructor compacto.

## 2. Enums: una lista cerrada de objetos

![enum Size con SMALL(250), MEDIUM(350) y LARGE(500): tres objetos creados una vez, cada uno con su campo ml y su ordinal; values(), valueOf("LARGE") y valueOf("Large") lanzando IllegalArgumentException](enum.es.svg)

```java
public enum Size {
    SMALL(250), MEDIUM(350), LARGE(500);       // las constantes van PRIMERO, luego ;

    private final int ml;
    Size(int ml) { this.ml = ml; }             // implícitamente private

    public int ml() { return ml; }
}

Size s = Size.MEDIUM;
s.name();               // "MEDIUM"
s.ordinal();            // 1   (posición, empezando en 0)
Size.values();          // [SMALL, MEDIUM, LARGE]
Size.valueOf("LARGE");  // LARGE  (exacto, distingue mayúsculas: "large" → IllegalArgumentException)
s == Size.MEDIUM;       // ✅ compara enums con == (cada constante es un único objeto)
```

**Enums con comportamiento por constante:**

```java
public enum Operation {
    PLUS  { public int apply(int a, int b) { return a + b; } },
    TIMES { public int apply(int a, int b) { return a * b; } };

    public abstract int apply(int a, int b);   // cada constante debe implementarlo
}
```

**Enums en switch** (no hace falta escribir `Size.`):

```java
int price = switch (size) {
    case SMALL -> 2;
    case MEDIUM -> 3;
    case LARGE -> 4;                           // todas las constantes cubiertas: exhaustivo, sin default
};
```

## 3. Clases e interfaces sealed (Java 17)

![sealed interface Shape permits Circle (final), Square (record) y Polygon (non-sealed); Triangle intenta implementarla y es rechazada](sealed.es.svg)

```java
public sealed interface Shape permits Circle, Square, Polygon { }

public final class Circle implements Shape { … }         // final: la familia termina aquí
public record Square(double side) implements Shape { }    // los records son implícitamente final
public non-sealed class Polygon implements Shape { … }    // non-sealed: cualquiera puede extender Polygon
// public class Triangle implements Shape { }             ❌ no está en la lista permits
```

| Cada subtipo permitido debe ser… | Significado |
| --- | --- |
| `final` | No más subclases |
| `sealed … permits …` | Otra lista cerrada |
| `non-sealed` | Abierto de nuevo desde aquí |

**Reglas:** los subtipos permitidos deben estar en el **mismo módulo** (o el mismo **paquete** si no hay módulos), y deben extender/implementar directamente el tipo sealed. Si están en el **mismo archivo**, se puede omitir `permits`.

## 4. El trío poderoso: sealed + records + pattern matching

Presiona **Play**:

```widget
{ "type": "uml", "src": "sealed-uml.json" }
```

```java
static double area(Shape s) {
    return switch (s) {
        case Circle c -> Math.PI * c.radius() * c.radius();
        case Square(double side) -> side * side;            // record pattern
        case Polygon p -> p.computeArea();
    };                                                       // sin default: el compilador conoce la lista completa
}
```

## 5. ¿Cuál debo usar?

| Necesitas… | Usa |
| --- | --- |
| Un portador de datos (DTO, value object, evento) | **record** |
| Un conjunto fijo de valores conocido al compilar (estado, tamaño, día) | **enum** |
| Un conjunto fijo de **tipos** con datos distintos (figuras, medios de pago, eventos) | **interfaz sealed + records** |
| Un objeto con estado que cambia y comportamiento | Una **clase** normal |

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| Accesor de un record | `p.x()`, no `p.getX()` |
| Campo de instancia extra en un record | No compila (los campos estáticos sí) |
| `this.x = …` en un constructor compacto | No compila: reasigna el parámetro en su lugar |
| Record que extiende una clase | No compila (puede implementar interfaces) |
| Posición de las constantes del enum | Deben ir **primero** en el cuerpo del enum |
| `new` sobre un enum / constructor de enum público | No compila |
| `ordinal()` | Empieza en **0** |
| `valueOf("small")` | Distingue mayúsculas: `IllegalArgumentException` |
| `case Size.SMALL` vs `case SMALL` | Ambos compilan desde Java 21; la forma corta es la clásica |
| Subtipo permitido sin `final`/`sealed`/`non-sealed` | Error de compilación (records y enums son implícitamente final) |
| Clase que no está en `permits` | Error de compilación |
| Switch sobre un tipo sealed | Exhaustivo sin `default` solo si cubre cada tipo permitido |

## Puntos clave

- **Record** = datos inmutables en una línea: campos final, constructor canónico, accesores, `equals`/`hashCode`/`toString`.
- Valida en el **constructor compacto**; copia de forma defensiva los componentes mutables.
- **Enum** = un conjunto cerrado de objetos únicos; puede tener campos, constructores y métodos; compáralos con `==`.
- **Sealed** = una jerarquía con lista de invitados; los subtipos son `final`, `sealed` o `non-sealed`.
- Sealed + records + patrones en switch = código **exhaustivo** que el compilador mantiene correcto.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
