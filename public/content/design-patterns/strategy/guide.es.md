# Strategy

> **En una frase:** pon cada variante de un algoritmo en su propia clase detrás de **una interfaz**, y **elige la que necesitas en tiempo de ejecución**.

**Categoría:** comportamiento · **También conocido como:** Policy (política)

## El problema

El costo de envío depende de la opción que elige el cliente:

```java
public Money shippingCost(Order order, Option option) {
    switch (option) {
        case STANDARD: return Money.of(5_000).plus(order.weightKg() * 1_000);
        case EXPRESS:  return Money.of(12_000).plus(order.weightKg() * 3_000);
        case PICKUP:   return Money.ZERO;
        case FREE_OVER_200K:
            return order.subtotal().isGreaterThan(Money.of(200_000))
                    ? Money.ZERO
                    : Money.of(5_000).plus(order.weightKg() * 1_000);  // ¡duplicado!
        // el próximo mes: SAME_DAY, INTERNATIONAL, BLACK_FRIDAY…
    }
    throw new IllegalArgumentException("Unknown option " + option);
}
```

Cada opción nueva edita el mismo método, los casos duplican lógica, y probar una regla obliga a pasar por todo el switch.

## La solución

Cada rama se vuelve una clase que implementa una **interfaz de estrategia**. Un objeto **contexto** guarda las estrategias y simplemente **delega** en la elegida. Misma entrada, misma interfaz, distinto algoritmo.

![Un mapa con tres rutas de la bodega al cliente: estándar, exprés y recoger en tienda; cada una se ilumina con su tiempo y costo](strategy.es.svg)

## La estructura

Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "strategy-uml.json" }
```

## Míralo en acción

El cliente cambia de exprés a recoger en tienda, y solo cambia la estrategia:

```widget
{ "type": "flow", "src": "strategy-flow.json" }
```

## Ejemplo: estrategias de envío con Spring

```java
public interface ShippingStrategy {
    Option option();                 // qué opción maneja
    Money cost(Order order);
}

@Component
class StandardShipping implements ShippingStrategy {
    public Option option() { return Option.STANDARD; }
    public Money cost(Order order) { return Money.of(5_000).plus(order.weightKg() * 1_000); }
}

@Component
class ExpressShipping implements ShippingStrategy {
    public Option option() { return Option.EXPRESS; }
    public Money cost(Order order) { return Money.of(12_000).plus(order.weightKg() * 3_000); }
}

@Component
class StorePickup implements ShippingStrategy {
    public Option option() { return Option.PICKUP; }
    public Money cost(Order order) { return Money.ZERO; }
}

// El contexto
@Service
public class ShippingCalculator {

    private final Map<Option, ShippingStrategy> strategies;

    public ShippingCalculator(List<ShippingStrategy> all) {      // Spring inyecta todas las implementaciones
        this.strategies = all.stream()
                .collect(Collectors.toMap(ShippingStrategy::option, s -> s));
    }

    public Money cost(Order order, Option option) {
        ShippingStrategy strategy = strategies.get(option);
        if (strategy == null) throw new IllegalArgumentException("Unsupported option " + option);
        return strategy.cost(order);
    }
}
```

Una opción nueva (entrega el mismo día) = **un `@Component` nuevo**. `ShippingCalculator` nunca cambia.

## Estrategias como lambdas

Si la estrategia es una **interfaz funcional** (un método abstracto), un lambda es una estrategia completa:

```java
ShippingStrategy pickup = order -> Money.ZERO;

// La estrategia más famosa del JDK: Comparator
orders.sort(Comparator.comparing(Order::total).reversed());   // el algoritmo de ordenamiento es fijo,
                                                              // la estrategia de comparación se pasa
```

| Usa una clase cuando… | Usa un lambda cuando… |
| --- | --- |
| Tiene dependencias (repositorios, clientes) | Es una regla de una línea |
| Necesita sus propias pruebas y un nombre | Es local a un solo lugar |
| Es un bean de Spring descubierto automáticamente | Se pasa como parámetro (`Comparator`, `Predicate`) |

## Estrategias que ya usas

| Dónde | Estrategia |
| --- | --- |
| `Comparator` | Cómo comparar dos objetos para `sort`, `TreeMap`, `max`… |
| `ThreadPoolExecutor` | `RejectedExecutionHandler`: qué hacer cuando la cola está llena |
| Spring Security | `PasswordEncoder` (BCrypt, Argon2…) |
| Spring | Implementaciones de `TaskExecutor`, `CacheManager`, `ResourceLoader` |
| Spring Retry / Resilience4j | Estrategias de espera (fija, exponencial) |

## Strategy vs. patrones parecidos

| | Strategy | Template Method | State |
| --- | --- | --- | --- |
| Mecanismo | **Composición**: cambiar un objeto | **Herencia**: sobrescribir pasos | Composición: el objeto estado cambia |
| Qué varía | **Todo** el algoritmo | **Algunos pasos** de un algoritmo fijo | El comportamiento según el **estado actual** |
| Quién decide | El **cliente** / la configuración | La **subclase** que instancias | Los **propios estados** (transiciones) |
| Cuándo | En ejecución | En compilación | En ejecución, automáticamente |

## Ventajas

- **Abierto/cerrado:** algoritmos nuevos sin tocar el contexto.
- **Sin condicionales:** el `switch` desaparece.
- **Se puede probar:** cada algoritmo se prueba solo con entradas/salidas simples.
- **Flexibilidad en ejecución:** elige según la entrada del usuario, la configuración, pruebas A/B o feature flags.
- **Reutilización:** la misma estrategia la pueden usar varios contextos.

## Desventajas

- **Más clases** (se mitiga con lambdas).
- **Los clientes deben conocer las opciones** para elegir una.
- **Excesivo para dos casos estables:** un `if` es más claro.
- **Datos comunes:** si cada estrategia necesita muchos datos del contexto, la interfaz puede volverse incómoda.

## Cuándo usarlo

- ✅ Varias variantes de un **algoritmo** (precios, comisiones, envíos, ordenamiento, rutas, reintentos, validaciones por país).
- ✅ Un `switch`/`if` sobre un tipo que no para de crecer.
- ✅ Necesitas elegir el comportamiento **en ejecución** o por configuración.
- ❌ Solo dos variantes simples que no van a cambiar.

## Errores comunes

1. Mantener un `switch` en el contexto para **crear** la estrategia (usa un mapa, inyección o una fábrica).
2. Estrategias que se conocen entre sí o comparten estado mutable.
3. Poner la lógica de selección dentro de cada estrategia *y* en el cliente.
4. Crear una interfaz "por si acaso" para un solo algoritmo.

## Patrones relacionados

- **State:** misma estructura; los estados se cambian a sí mismos.
- **Template Method:** alternativa basada en herencia para variar pasos.
- **Factory Method / Abstract Factory:** se usan a menudo para crear la estrategia correcta.
- **Decorator:** cambia la *piel* de un objeto; Strategy cambia sus *entrañas*.

## Puntos clave

- Strategy = **una interfaz, una clase por algoritmo, elegida en ejecución**.
- El **contexto delega**; sin `switch`.
- En Spring, inyecta `List`/`Map` de estrategias; agregar una = agregar un bean.
- Los lambdas son estrategias: `Comparator` es el ejemplo clásico.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
