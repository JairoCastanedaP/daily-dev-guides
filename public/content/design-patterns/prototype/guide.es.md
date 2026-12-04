# Prototype

> **En una frase:** crea objetos nuevos **copiando un objeto existente y ya configurado** (el prototipo) en lugar de construirlos desde cero.

**Categoría:** creacional · **También conocido como:** Clone

## El problema

Cada mes tu servicio de facturación crea miles de facturas. Cada una parte de una **plantilla**: encabezado de la empresa, logo, reglas de impuestos por país, líneas por defecto (envío, cargo de manejo), pie de página y moneda. Construir esa plantilla implica **consultas a la base de datos y lectura de configuración**.

Construirla desde cero para cada factura es lento. Compartir **un solo** objeto plantilla entre facturas es peligroso: la primera factura que agregue una línea la cambiaría para todos.

## La solución

Construye la plantilla **una vez**, guárdala como **prototipo** y dale a cada factura una **copia**. La copia empieza con todo configurado, y el cliente solo personaliza las diferencias.

![Una fotocopiadora copia una plantilla; cada copia recibe la etiqueta de un cliente distinto](prototype.es.svg)

## La estructura

Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "prototype-uml.json" }
```

## Míralo en acción

```widget
{ "type": "flow", "src": "prototype-flow.json" }
```

## Lo único que debes hacer bien: copia superficial vs. profunda

Una **copia superficial** (shallow) crea un objeto principal nuevo, pero sus campos siguen apuntando a los **mismos** objetos anidados. Si un objeto anidado es **mutable** (un `ArrayList`, un array, una entidad mutable), cambiarlo a través de la copia también cambia el original:

![Izquierda: copia superficial, ambos objetos comparten una lista y el original cambia. Derecha: copia profunda, cada objeto tiene su propia lista](shallow-vs-deep.es.svg)

| Tipo de campo | ¿Sirve una copia superficial? | Por qué |
| --- | --- | --- |
| Primitivos (`int`, `long`) | ✅ | Se copian por valor |
| Objetos inmutables (`String`, `BigDecimal`, records, `List.of(…)`) | ✅ | Nadie puede cambiarlos |
| Colecciones y arrays mutables | ❌ cópialos | Estado compartido = efectos secundarios |
| Objetos mutables (entidades, builders) | ❌ cópialos | La misma razón |

## Ejemplo: plantillas de factura

```java
public interface Prototype<T> {
    T copy();
}

public class InvoiceTemplate implements Prototype<InvoiceTemplate> {

    private final Header header;              // record inmutable → se puede compartir
    private final List<TaxRule> taxRules;     // List.copyOf(...) → inmutable, se puede compartir
    private final List<Line> lines;           // mutable → hay que copiarla

    public InvoiceTemplate(Header header, List<TaxRule> taxRules, List<Line> lines) {
        this.header = header;
        this.taxRules = List.copyOf(taxRules);
        this.lines = new ArrayList<>(lines);
    }

    // constructor de copia
    private InvoiceTemplate(InvoiceTemplate original) {
        this.header = original.header;
        this.taxRules = original.taxRules;
        this.lines = new ArrayList<>(original.lines);   // ← la parte profunda
    }

    @Override
    public InvoiceTemplate copy() {
        return new InvoiceTemplate(this);
    }

    public void addLine(Line line) { lines.add(line); }
}
```

Un **registro** guarda los originales y solo entrega copias:

```java
@Component
public class TemplateRegistry {
    private final Map<String, InvoiceTemplate> templates = new ConcurrentHashMap<>();

    public void register(String name, InvoiceTemplate template) {
        templates.put(name, template);
    }

    public InvoiceTemplate get(String name) {
        InvoiceTemplate original = templates.get(name);
        if (original == null) throw new IllegalArgumentException("Unknown template: " + name);
        return original.copy();               // nunca el original
    }
}

// Uso
InvoiceTemplate invoice = registry.get("standard");
invoice.addLine(new Line("Coffee", 2));       // la plantilla "standard" queda intacta
```

## Formas de copiar en Java

| Técnica | Veredicto |
| --- | --- |
| `Cloneable` + `Object.clone()` | ⚠️ Evítalo (*Effective Java*, ítem 13): superficial por defecto, excepción checked, no funciona con campos `final`, no se ejecuta ningún constructor |
| **Constructor de copia** `new X(original)` | ✅ Claro, seguro en tipos, funciona con campos `final` |
| **Fábrica de copia estática** `X.copyOf(original)` | ✅ Lo mismo, con un nombre descriptivo |
| **Records + withers** `price.withAmount(10)` | ✅ Para objetos inmutables: copia con un cambio |
| **Lombok** `@Builder(toBuilder = true)` → `order.toBuilder().discount("X").build()` | ✅ Copiar + modificar con un builder |
| Serialización (Jackson, `ObjectOutputStream`) | ⚠️ Profunda pero lenta; solo para grafos complejos |

```java
public record Price(BigDecimal amount, Currency currency) {
    public Price withAmount(BigDecimal newAmount) {     // un "wither"
        return new Price(newAmount, currency);
    }
}
```

## Prototype vs. el scope prototype de Spring

Comparten nombre, pero son **ideas distintas**:

| | Prototype GoF | `@Scope("prototype")` de Spring |
| --- | --- | --- |
| Cómo se crea el objeto nuevo | **Copiando** una instancia existente y configurada | Llamando **otra vez** al constructor |
| Propósito | Evitar una configuración costosa; obtener un objeto preconfigurado | No compartir el bean; dar a cada punto de inyección su propia instancia |

## Ventajas

- **Rendimiento:** la configuración costosa ocurre una vez; las copias son baratas.
- **Objetos preconfigurados:** los clientes reciben un objeto listo y cambian solo lo distinto.
- **Menos subclases:** las "variantes" son prototipos configurados de forma distinta en un registro, no clases nuevas.
- **Desacoplamiento:** los clientes pueden copiar objetos sin conocer su clase concreta (`Prototype<T>`).

## Desventajas

- **Las copias profundas son delicadas:** objetos mutables anidados, referencias circulares, objetos que tienen recursos (conexiones, streams).
- **Es fácil introducir bugs sutiles** con copias superficiales (estado compartido).
- **Cada clase del grafo** debe saber copiarse.

## Cuándo usarlo

- ✅ Crear el objeto es **costoso** (I/O, parsing, cálculo pesado) y necesitas muchos parecidos.
- ✅ Tienes unas pocas **configuraciones predefinidas** (plantillas, ajustes por defecto, niveles de un juego, fixtures de prueba).
- ✅ Trabajas con objetos **inmutables**: "modificar" significa "copiar con un cambio".
- ❌ Los objetos son baratos de crear con un constructor o un builder.

## Errores comunes

1. Hacer copia superficial de una lista o array mutable (el bug clásico).
2. Entregar el **original** desde el registro en lugar de una copia.
3. Usar `clone()` y olvidar que no llama a ningún constructor (se salta la validación).
4. Copiar un objeto que tiene un recurso (una conexión a BD, un archivo abierto) como si fueran datos simples.
5. Confundirlo con el scope prototype de Spring en una entrevista.

## Patrones relacionados

- **Abstract Factory:** puede guardar prototipos y devolver copias en vez de usar `new`.
- **Builder:** `toBuilder()` es una combinación de prototype + builder.
- **Memento:** también copia el estado, pero para restaurarlo después.

## Puntos clave

- Prototype = **copiar un objeto configurado** en lugar de construir uno nuevo.
- Usa un **registro** para guardar los originales; devuelve siempre **copias**.
- Copia los campos **mutables** (copia profunda); los inmutables se pueden compartir.
- Prefiere **constructores de copia**, fábricas de copia o withers antes que `clone()`.
- El **scope** prototype de Spring es un concepto distinto.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
