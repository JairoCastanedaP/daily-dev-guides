# Composite

> **En una frase:** construye **estructuras de árbol** donde un grupo implementa la misma interfaz que un elemento individual, para que los clientes traten **un ítem y un grupo completo de la misma forma**.

**Categoría:** estructural

## El problema

Marketing lanza **combos**: un *combo home office* con un laptop y un *pack de accesorios*, que a su vez contiene un mouse y un teclado. Cada combo tiene su propio descuento.

La primera versión tenía una clase `Bundle` con una `List<Product>`. Luego alguien necesitó un combo **dentro** de otro combo, y el código se llenó de verificaciones:

```java
for (Object item : cart.items()) {
    if (item instanceof Product p) {
        total = total.plus(p.price());
    } else if (item instanceof Bundle b) {
        for (Object child : b.items()) {
            if (child instanceof Product p) { … }
            else if (child instanceof Bundle inner) { … }   // ¿y un tercer nivel?
        }
    }
}
```

El mismo enredo aparece en los envíos (peso), en las facturas (líneas) y en el stock (reservas).

## La solución

Una interfaz para **todo lo que puedes poner en un carrito**. Un producto la implementa. Un combo **también** la implementa, y **contiene una lista de esa misma interfaz**, así puede guardar productos u otros combos, a cualquier profundidad. Cada operación del combo simplemente les pregunta a sus hijos y combina las respuestas: la **recursión** hace el resto.

![Un árbol: las hojas tienen precios y las sumas suben por los combos, cada uno aplicando su descuento](composite.es.svg)

## La estructura

Fíjate en las dos flechas entre `Bundle` y `CatalogItem`: **implementa** la interfaz y **contiene** ítems de ella. Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "composite-uml.json" }
```

## Míralo en acción

```widget
{ "type": "flow", "src": "composite-flow.json" }
```

## Ejemplo: productos y combos

```java
// Componente
public sealed interface CatalogItem permits Product, Bundle {
    String name();
    Money price();
    Weight weight();
}

// Hoja
public record Product(String name, Money price, Weight weight) implements CatalogItem { }

// Compuesto
public final class Bundle implements CatalogItem {

    private final String name;
    private final Percent discount;
    private final List<CatalogItem> children = new ArrayList<>();

    public Bundle(String name, Percent discount) {
        this.name = name;
        this.discount = discount;
    }

    public Bundle add(CatalogItem item) {
        if (item == this || (item instanceof Bundle b && b.contains(this))) {
            throw new IllegalArgumentException("A bundle can't contain itself");
        }
        children.add(item);
        return this;
    }

    public String name() { return name; }

    public Money price() {                                   // recursivo
        Money sum = children.stream().map(CatalogItem::price).reduce(Money.ZERO, Money::plus);
        return sum.minus(discount.of(sum));
    }

    public Weight weight() {                                 // también recursivo
        return children.stream().map(CatalogItem::weight).reduce(Weight.ZERO, Weight::plus);
    }

    private boolean contains(CatalogItem item) {
        return children.stream().anyMatch(c -> c == item || (c instanceof Bundle b && b.contains(item)));
    }
}
```

Construir el árbol y usarlo:

```java
Bundle accessories = new Bundle("Accessories pack", Percent.of(5))
        .add(new Product("Mouse", Money.of(25), Weight.grams(90)))
        .add(new Product("Keyboard", Money.of(45), Weight.grams(600)));

Bundle homeOffice = new Bundle("Home-office bundle", Percent.of(10))
        .add(new Product("Laptop", Money.of(800), Weight.kg(1.8)))
        .add(accessories);                       // un combo dentro de un combo

Money total = cart.items().stream()              // sin instanceof en ningún lado
        .map(CatalogItem::price)
        .reduce(Money.ZERO, Money::plus);        // $779.85 para el combo home office
```

> **Truco de Java 17+:** una interfaz `sealed` documenta que hay exactamente dos tipos de ítem (hoja y compuesto) y permite que `switch` verifique la exhaustividad cuando *sí* necesitas distinguirlos.

## Transparencia vs. seguridad: ¿dónde va `add()`?

| Opción | `add()` declarado en | Pros | Contras |
| --- | --- | --- | --- |
| **Seguridad** ✅ (común en Java) | Solo `Bundle` | No puedes llamar `add()` en un producto | El cliente debe saber que tiene un `Bundle` para agregar hijos |
| **Transparencia** (GoF clásico) | `CatalogItem` | Interfaz totalmente uniforme | Las hojas deben lanzar `UnsupportedOperationException` (rompe LSP) |

## Composites que ya usas

| Dónde | Compuesto |
| --- | --- |
| Swing/AWT | `Container` contiene `Component`s, y él mismo es un `Component` |
| Sistemas de archivos | Un directorio contiene archivos y directorios (`java.nio.file.Files.walk` recorre el árbol) |
| DOM de XML/HTML | `Node` con `Node`s hijos |
| Spring | `CompositeCacheManager`, `CompositePropertySource`, `HandlerMethodArgumentResolverComposite` |
| Spring Boot Actuator | `CompositeHealthContributor`: la salud de un grupo es la combinación de la salud de sus miembros |
| Seguridad | Roles que contienen permisos y otros roles |

## Ventajas

- **Trato uniforme:** a los clientes no les importa si tienen un ítem o un árbol completo.
- **Sin verificaciones de tipo:** la llamada polimórfica reemplaza las cadenas de `instanceof`.
- **Cualquier profundidad** gratis, gracias a la recursión.
- **Abierto/cerrado:** nuevos tipos de ítem (una hoja "tarjeta de regalo", un compuesto "suscripción") encajan sin cambiar los clientes.

## Desventajas

- **Interfaz demasiado general:** las operaciones que no tienen sentido para hojas o compuestos tientan a hacer implementaciones de relleno.
- **Difícil restringir la estructura:** "un combo no puede contener tarjetas de regalo" necesita validación extra.
- **Riesgos de la recursión:** los ciclos causan bucles infinitos; los árboles muy profundos pueden desbordar la pila.
- **Rendimiento:** recalcular árboles grandes en cada llamada puede necesitar caché.

## Cuándo usarlo

- ✅ Tus datos son una **jerarquía parte-todo**: combos, menús, organigramas, carpetas, categorías, grupos de permisos, árboles de UI.
- ✅ Los clientes deben manejar **elementos individuales y grupos de la misma forma**.
- ✅ La profundidad del árbol no es fija.
- ❌ La estructura es plana, o los grupos y los ítems realmente necesitan operaciones distintas.

## Errores comunes

1. Mantener verificaciones `instanceof` en el cliente: a la interfaz le falta una operación.
2. Permitir ciclos (un combo que se contiene a sí mismo).
3. Exponer la lista mutable interna de hijos.
4. Poner `add()` en el componente y dejar que las hojas lo ignoren en silencio.
5. Mezclar la navegación del árbol (enlaces al padre) con la lógica de negocio sin necesidad.

## Patrones relacionados

- **Decorator:** también "implementa y contiene la misma interfaz", pero envuelve **un** objeto para agregar comportamiento.
- **Iterator / Visitor:** recorren un compuesto o aplican operaciones a cada nodo.
- **Builder:** cómodo para construir árboles complejos.
- **Chain of Responsibility:** una petición puede subir por la cadena de padres de un compuesto.

## Puntos clave

- Composite = **implementa Y contiene la interfaz componente**.
- Las hojas responden directamente; los compuestos **les preguntan a sus hijos y combinan** (recursión).
- Los clientes tratan **un ítem y un árbol** de la misma forma, sin `instanceof`.
- Protege el árbol: **sin ciclos**, profundidad controlada.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
