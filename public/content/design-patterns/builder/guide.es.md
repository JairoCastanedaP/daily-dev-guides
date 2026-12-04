# Builder

> **En una frase:** construye un objeto complejo **paso a paso** con métodos con nombre, y obtén al final un resultado **válido e inmutable**.

**Categoría:** creacional

## El problema

Un pedido tiene dos valores obligatorios (cliente e ítems) y muchos opcionales: código de descuento, envoltura de regalo, dirección de envío, notas, prioridad… La solución clásica es un **constructor telescópico**:

```java
new Order(42, items);
new Order(42, items, "SUMMER10");
new Order(42, items, "SUMMER10", true);
new Order(42, items, null, false, null, "Leave at the door", Priority.HIGH);   // 😵
```

Problemas:

- **Ilegible:** ¿qué significan `null`, `false` y `true`?
- **Propenso a errores:** dos parámetros `String` se pueden intercambiar y el compilador no lo nota.
- **La alternativa con setters es peor:** `new Order()` + 7 setters crea un objeto **a medio construir y mutable** que se puede usar antes de ser válido.

## La solución

Un objeto aparte, el **builder**, junta los valores uno a uno con **métodos con nombre**. Al final, `build()` **valida** todo y crea el objeto real de una sola vez.

![Cada llamada del builder deja caer una parte en el paquete; build() lo cierra y lo sella como un pedido inmutable](builder.es.svg)

## La estructura

Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "builder-uml.json" }
```

## Míralo en acción

```widget
{ "type": "flow", "src": "builder-flow.json" }
```

## Ejemplo: un pedido inmutable

```java
public final class Order {

    private final long customerId;
    private final List<Item> items;
    private final String discountCode;     // opcional
    private final boolean giftWrap;        // opcional, por defecto false

    private Order(Builder b) {             // privado: solo el builder puede llamarlo
        this.customerId = b.customerId;
        this.items = List.copyOf(b.items); // copia defensiva e inmutable
        this.discountCode = b.discountCode;
        this.giftWrap = b.giftWrap;
    }

    public static Builder builder() { return new Builder(); }

    // solo getters, sin setters…

    public static final class Builder {
        private long customerId;
        private final List<Item> items = new ArrayList<>();
        private String discountCode;
        private boolean giftWrap;

        private Builder() { }

        public Builder customer(long id)          { this.customerId = id; return this; }
        public Builder item(String sku, int qty)  { items.add(new Item(sku, qty)); return this; }
        public Builder discount(String code)      { this.discountCode = code; return this; }
        public Builder giftWrap()                 { this.giftWrap = true; return this; }

        public Order build() {
            if (customerId <= 0) throw new IllegalStateException("customer is required");
            if (items.isEmpty()) throw new IllegalStateException("an order needs at least one item");
            return new Order(this);
        }
    }
}
```

Usándolo:

```java
Order order = Order.builder()
        .customer(42)
        .item("SKU-COFFEE", 2)
        .item("SKU-MUG", 1)
        .discount("SUMMER10")
        .build();
```

> **Dos consejos:** pon los valores **obligatorios** en `builder(customerId)` si quieres que el compilador los exija, y valida las **reglas entre campos** (p. ej. "envolver para regalo requiere dirección de envío") en `build()`.

## Con Lombok

Lombok genera el builder en tiempo de compilación:

```java
@Builder
@Getter
public class Order {
    private final long customerId;
    @Singular private final List<Item> items;        // genera item(…) e items(…)
    private final String discountCode;
    @Builder.Default private final Priority priority = Priority.NORMAL;
}

Order order = Order.builder().customerId(42).item(coffee).build();
```

Lombok no valida por ti: agrega las verificaciones en un `build()` propio o con Bean Validation.

## Builders que ya usas

| API | Ejemplo |
| --- | --- |
| `StringBuilder` | `new StringBuilder().append("Hi ").append(name).toString()` |
| Cliente HTTP de Java | `HttpRequest.newBuilder(uri).header("Accept", "application/json").GET().build()` |
| Streams | `Stream.<String>builder().add("a").add("b").build()` |
| Spring MVC | `ResponseEntity.status(201).header("Location", url).body(dto)` |
| Spring | `UriComponentsBuilder.fromPath("/orders/{id}").buildAndExpand(id)` |
| Spring WebFlux | `WebClient.builder().baseUrl(url).defaultHeader(…).build()` |

## Builders en las pruebas: test data builders

```java
class OrderTestData {
    static Order.Builder anOrder() {
        return Order.builder()             // valores por defecto sensatos
                .customer(1)
                .item("SKU-DEFAULT", 1);
    }
}

@Test
void appliesTheDiscount() {
    Order order = anOrder().discount("SUMMER10").build();   // solo lo que importa para ESTA prueba
    assertThat(pricing.total(order)).isEqualTo(new Money("90.00"));
}
```

## Ventajas

- **Legible:** cada valor tiene nombre; el código se lee como una frase.
- **Seguro:** la validación en `build()` hace que no puedan existir objetos inválidos.
- **Resultados inmutables:** campos final, sin setters, seguros para compartir entre hilos.
- **Flexible:** valores opcionales en cualquier orden; valores por defecto en un solo lugar.

## Desventajas

- **Más código:** una segunda clase con campos duplicados (Lombok ayuda).
- **Excesivo para objetos pequeños:** para 2–3 campos obligatorios, un constructor o un `record` es más claro.
- **Los valores obligatorios faltantes se detectan en ejecución,** no en compilación (a menos que los pases a `builder(…)`).

## Cuándo usarlo

- ✅ Objetos con **4+ parámetros**, sobre todo opcionales o varios del mismo tipo.
- ✅ Objetos de dominio y value objects **inmutables**.
- ✅ Objetos de configuración y **peticiones HTTP**.
- ✅ **Datos de prueba**.
- ❌ Contenedores de datos simples con pocos campos obligatorios: usa un `record`.

## Errores comunes

1. Métodos del builder que no hacen `return this` (no se pueden encadenar).
2. Ninguna validación en `build()`: solo moviste el problema.
3. Dejar setters en el producto, así que no es realmente inmutable.
4. Exponer la lista interna del builder sin una copia defensiva.
5. Reutilizar por accidente la misma instancia del builder para construir dos objetos.

## Patrones relacionados

- **Abstract Factory** devuelve el producto de inmediato; **Builder** lo construye paso a paso.
- **Composite:** los builders son útiles para crear estructuras de árbol.
- **Prototype:** `toBuilder()` (Lombok) crea un builder ya lleno con los valores de un objeto existente.

## Puntos clave

- Builder reemplaza los **constructores telescópicos** y los objetos a medio construir.
- **Métodos con nombre encadenables** + **validación en `build()`** + **constructor privado**.
- El resultado es **completo, válido e inmutable**.
- `@Builder` de Lombok elimina el código repetitivo; la validación sigue siendo tuya.
- Ideal para **datos de prueba**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
