# Factory Method

> **En una frase:** define un método para crear un objeto y deja que **las subclases decidan qué clase** instanciar.

**Categoría:** creacional · **También conocido como:** constructor virtual

## El problema

Tu tienda envía una notificación cuando se confirma un pedido. Empezó con correo:

```java
public void notify(Order order) {
    String message = "Order " + order.id() + " confirmed";
    EmailChannel channel = new EmailChannel(smtpClient);   // ❌ clase fija en el código
    channel.send(message);
}
```

Después marketing pidió SMS. Luego notificaciones push. Luego WhatsApp. Cada vez alguien edita este método y agrega otro `if`. La lógica común (armar el mensaje, registrarlo, enviarlo) se mezcla con la decisión **"¿qué clase creo?"**.

## La solución

Separa las dos cosas:

- El **algoritmo común** se queda en una clase base (el **creador**).
- La **creación** pasa a un método, el **método fábrica**, que las subclases sobrescriben.

![La máquina notify() sigue igual; cada subclase conecta un canal distinto en la ranura createChannel()](factory-method.es.svg)

## La estructura

Cuatro roles: **Producto** (interfaz), **Productos concretos**, **Creador** (declara el método fábrica) y **Creadores concretos** (lo implementan). Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "factory-method-uml.json" }
```

## Míralo en acción

Qué pasa en ejecución cuando el servicio de pedidos notifica a un cliente que prefiere SMS:

```widget
{ "type": "flow", "src": "factory-method-flow.json" }
```

## Ejemplo: notificaciones

```java
// Producto
public interface Channel {
    void send(String message);
}

// Productos concretos
public class EmailChannel implements Channel {
    public void send(String message) { /* SMTP */ }
}

public class SmsChannel implements Channel {
    public void send(String message) { /* API del proveedor de SMS */ }
}

// Creador
public abstract class Notifier {

    public void notify(Order order) {                 // el algoritmo común
        String message = "Order " + order.id() + " confirmed";
        log.info("Sending: {}", message);
        createChannel().send(message);                // ← llama al método fábrica
    }

    protected abstract Channel createChannel();       // ← el método fábrica
}

// Creadores concretos
public class EmailNotifier extends Notifier {
    protected Channel createChannel() { return new EmailChannel(); }
}

public class SmsNotifier extends Notifier {
    protected Channel createChannel() { return new SmsChannel(); }
}
```

Agregar WhatsApp = `WhatsAppChannel` + `WhatsAppNotifier`. **Ninguna clase existente cambia** (principio abierto/cerrado).

> **Extra:** el método fábrica no tiene que ser abstracto. Puede tener una implementación por defecto (p. ej. correo) que las subclases sobrescriben solo cuando necesitan algo distinto.

## Factory Method, simple factory y métodos fábrica estáticos

La palabra "factory" se usa para tres cosas distintas. No las mezcles en una entrevista:

| | Factory Method GoF | Simple factory | Método fábrica estático |
| --- | --- | --- | --- |
| Qué es | Un método sobrescribible; **las subclases** eligen la clase | Una clase con un método `create(type)`, normalmente un `switch` | Un método estático en lugar de un constructor |
| Usa herencia | ✅ | ❌ | ❌ |
| Un tipo nuevo significa… | Una subclase nueva | Editar el `switch` | Depende |
| Ejemplos | `Collection.iterator()` | `ChannelFactory.create("sms")` | `List.of()`, `LocalDate.of()`, `Optional.empty()` |

Una **simple factory** en Java moderno con un mapa de suppliers suele ser suficiente:

```java
private static final Map<ChannelType, Supplier<Channel>> CHANNELS = Map.of(
        ChannelType.EMAIL, EmailChannel::new,
        ChannelType.SMS,   SmsChannel::new);

public static Channel create(ChannelType type) {
    return CHANNELS.get(type).get();
}
```

## En Java y Spring

- **`Collection.iterator()`**: el método fábrica de libro. `ArrayList`, `HashSet` y `TreeMap.keySet()` crean cada uno su propio `Iterator`.
- **Métodos `@Bean`**: métodos fábrica que Spring llama para crear beans.

  ```java
  @Bean
  Channel channel(NotificationProperties props) {
      return props.useSms() ? new SmsChannel() : new EmailChannel();
  }
  ```

- **`FactoryBean<T>`**: un bean de Spring cuyo trabajo es producir otro objeto (se usa internamente para repositorios JPA, proxies…).
- **En Spring, muchas veces puedes saltarte las subclases:** haz cada canal un `@Component`, inyecta `Map<String, Channel>` y elige por nombre de bean.

## Ventajas

- **Desacoplamiento:** el creador trabaja con la interfaz `Channel`, nunca con clases concretas.
- **Abierto/cerrado:** los productos nuevos son clases nuevas.
- **Un solo lugar para la creación:** el conocimiento de "qué clase" vive en un método por subclase.
- **Reutiliza el algoritmo común** de la clase base.

## Desventajas

- **Más clases:** a menudo una subclase creadora por producto (jerarquías paralelas).
- **Basado en herencia:** si el creador ya extiende otra cosa, o la lógica es simple, la composición (inyectar un `Supplier<Channel>`) es más liviana.
- **Excesivo para 2 tipos estables:** un `switch` simple se lee mejor.

## Cuándo usarlo

- ✅ Una clase tiene un **algoritmo fijo** pero el **objeto con el que trabaja** varía según la subclase.
- ✅ Frameworks y librerías: dejas que los usuarios extiendan tu clase y decidan qué crear.
- ✅ Quieres concentrar "qué clase instanciar" en un solo lugar sobrescribible.
- ❌ Las variantes no necesitan subclases distintas: prefiere una simple factory, un mapa de suppliers o la inyección de Spring.

## Errores comunes

1. Llamar al método fábrica desde el **constructor** del creador (la subclase aún no está inicializada).
2. Hacer **público** el método fábrica cuando solo deberían usarlo las subclases.
3. Confundirlo con **Abstract Factory** (ese crea *familias* de objetos; siguiente tema).
4. Crear una subclase por producto cuando bastaría un `Map<Type, Supplier<…>>`.

## Patrones relacionados

- **Template Method:** Factory Method suele ser un paso de un template method (aquí, `notify()`).
- **Abstract Factory:** normalmente se implementa con varios métodos fábrica.
- **Prototype:** una alternativa que crea objetos copiando en lugar de usar subclases.

## Puntos clave

- El **creador** tiene la lógica común; las **subclases** eligen el producto concreto.
- Los clientes dependen de la **interfaz del producto**, no de clases concretas.
- Producto nuevo = clases nuevas, **sin ediciones** (OCP).
- `Collection.iterator()` y los métodos `@Bean` de Spring son métodos fábrica que ya usas.
- Para casos simples, una **simple factory** o un mapa de suppliers está bien.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
