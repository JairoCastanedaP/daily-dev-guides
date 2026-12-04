# Singleton

> **En una frase:** garantiza que una clase tenga **una sola instancia** y da a toda la aplicación **un solo lugar** para obtenerla.

**Categoría:** creacional · **También conocido como:** "el único"

## El problema

Algunos objetos deben ser únicos. Imagina `SequenceGenerator`, la clase que entrega los números de pedido. Si el servicio de pedidos y el de facturas crearan cada uno su propio generador, cada uno tendría su propio contador, y dos pedidos podrían recibir **el mismo número**.

Otros candidatos típicos: la configuración de la aplicación, una caché en memoria, un pool de conexiones, un registro de manejadores.

![Cuatro servicios comparten la misma instancia de SequenceGenerator; no se puede crear una segunda](singleton.es.svg)

## La solución

La clase se protege a sí misma:

1. Un **constructor privado**: nadie de afuera puede llamar a `new`.
2. Un **campo estático privado** que guarda la única instancia.
3. Un **método estático público** (`getInstance()`) que siempre devuelve esa instancia.

Presiona **Reproducir** para construir el diagrama paso a paso:

```widget
{ "type": "uml", "src": "singleton-uml.json" }
```

> **Cómo leer el UML:** `-` significa privado, `+` significa público. Las cajas con 👤 son clientes: el código que usa el patrón.

## Seis formas de escribirlo en Java

### 1. Inicialización temprana (eager)

```java
public final class SequenceGenerator {
    private static final SequenceGenerator INSTANCE = new SequenceGenerator();
    private final AtomicLong counter = new AtomicLong();

    private SequenceGenerator() { }

    public static SequenceGenerator getInstance() { return INSTANCE; }

    public long next() { return counter.incrementAndGet(); }
}
```

Simple y thread-safe (la JVM la crea cuando carga la clase). La instancia existe aunque nadie la use, lo cual normalmente no es problema.

### 2. Inicialización perezosa (❌ no es thread-safe)

```java
private static SequenceGenerator instance;

public static SequenceGenerator getInstance() {
    if (instance == null) {
        instance = new SequenceGenerator();
    }
    return instance;
}
```

Funciona en un programa de un solo hilo… y falla en un servidor web. Mira por qué:

```widget
{ "type": "flow", "src": "race-flow.json" }
```

### 3. Método synchronized

```java
public static synchronized SequenceGenerator getInstance() { … }
```

Correcto, pero cada llamada toma un lock, incluso cuando la instancia ya existe.

### 4. Double-checked locking

```java
private static volatile SequenceGenerator instance;   // volatile es imprescindible

public static SequenceGenerator getInstance() {
    SequenceGenerator result = instance;
    if (result == null) {                       // 1ª verificación, sin lock
        synchronized (SequenceGenerator.class) {
            result = instance;
            if (result == null) {               // 2ª verificación, con lock
                instance = result = new SequenceGenerator();
            }
        }
    }
    return result;
}
```

Rápido después de la primera llamada, pero fácil de hacer mal: sin `volatile`, otro hilo podría ver un objeto **a medio construir**.

### 5. Holder (inicialización bajo demanda) ✅

```java
public final class SequenceGenerator {
    private SequenceGenerator() { }

    private static class Holder {
        static final SequenceGenerator INSTANCE = new SequenceGenerator();
    }

    public static SequenceGenerator getInstance() {
        return Holder.INSTANCE;     // Holder se carga la primera vez que se ejecuta esta línea
    }
}
```

Perezoso **y** thread-safe sin locks: la JVM inicializa una clase una sola vez.

### 6. Singleton con enum ✅ (recomendado por *Effective Java*)

```java
public enum SequenceGenerator {
    INSTANCE;

    private final AtomicLong counter = new AtomicLong();

    public long next() { return counter.incrementAndGet(); }
}

long number = SequenceGenerator.INSTANCE.next();
```

La versión más corta, thread-safe y protegida contra la reflexión y la serialización (que en las otras versiones pueden crear instancias extra).

| Versión | Perezosa | Thread-safe | Protegida contra reflexión/serialización |
| --- | --- | --- | --- |
| Temprana | ❌ | ✅ | ❌ |
| Perezosa | ✅ | ❌ | ❌ |
| Synchronized | ✅ | ✅ (más lenta) | ❌ |
| Double-checked locking | ✅ | ✅ (con `volatile`) | ❌ |
| Holder | ✅ | ✅ | ❌ |
| **Enum** | ❌ | ✅ | ✅ |

## Singleton en Spring: deja que lo haga el contenedor

En una aplicación Spring Boot casi nunca escribes el código anterior. **Todo bean es singleton por defecto**: el contenedor crea una instancia por contexto de aplicación y la inyecta donde se necesite.

```java
@Component
public class SequenceGenerator {             // una clase normal: constructor público, sin static
    private final AtomicLong counter = new AtomicLong();
    public long next() { return counter.incrementAndGet(); }
}

@Service
public class OrderService {
    private final SequenceGenerator sequence;

    public OrderService(SequenceGenerator sequence) {   // dependencia visible
        this.sequence = sequence;
    }
}
```

| | Singleton GoF | Bean singleton de Spring |
| --- | --- | --- |
| Quién garantiza "solo uno" | La propia clase (constructor privado) | El contenedor |
| Alcance | Uno por class loader (≈ por JVM) | Uno por contexto de aplicación |
| Cómo lo obtienes | `SequenceGenerator.getInstance()` (dependencia oculta) | Inyección por constructor (dependencia visible) |
| Pruebas | Difícil de reemplazar | Pasas un fake en el constructor |

> **Cuidado:** un bean singleton lo comparten **todos los hilos**. Mantenlo **sin estado**: nunca guardes datos de la petición (usuario actual, pedido actual) en sus campos.

## Ventajas

- **Instancia única garantizada** para recursos que deben ser únicos.
- **Acceso controlado** desde un punto conocido.
- **Creación perezosa** posible, ahorrando tiempo de arranque en objetos pesados.

## Desventajas

- **Estado global disfrazado:** cualquier clase puede llamar a `getInstance()`, así que las dependencias quedan ocultas.
- **Difícil de probar:** no es fácil reemplazarlo por un fake, y el estado se filtra entre pruebas.
- **Rompe SRP:** la clase hace su trabajo **y** además administra su propio ciclo de vida.
- **Trampas de concurrencia:** las versiones perezosas ingenuas crean dos instancias con carga.

## Cuándo usarlo

- ✅ Un recurso realmente único en código **fuera** de un contenedor DI: una librería, una herramienta CLI, una utilidad como `Runtime.getRuntime()`.
- ✅ Objetos sin estado y costosos de crear (p. ej. un `ObjectMapper` configurado) — en Spring, como bean.
- ❌ Para compartir datos entre clases "porque es fácil" (eso es una variable global).
- ❌ En código Spring: declara un bean en su lugar.

**En el JDK:** `Runtime.getRuntime()`, `Desktop.getDesktop()`, `Collections.emptyList()`.

## Errores comunes

1. Inicialización perezosa sin sincronización en una aplicación con varios hilos.
2. Double-checked locking sin `volatile`.
3. Guardar datos de cada petición en los campos de un bean singleton.
4. Llamar a `getInstance()` en lo profundo del código de negocio en lugar de inyectar la dependencia.
5. Suponer "uno por JVM": con varios class loaders (o varios contextos de Spring) puedes tener más de uno.

## Patrones relacionados

- **Factory Method / Abstract Factory:** una fábrica concreta suele ser un singleton.
- **Facade:** normalmente basta con un solo objeto fachada.
- **Inyección de dependencias:** la alternativa moderna al singleton clásico.

## Puntos clave

- Singleton = **una instancia + un punto de acceso**.
- Constructor privado, campo estático, getter estático… o simplemente un **enum**.
- La inicialización perezosa ingenua **no es thread-safe**; usa el holder o un enum.
- En Spring, los beans son singleton por defecto: **inyéctalos, no llames a `getInstance()`**.
- Mantén los singletons **sin estado**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
