# Factory Method

> **In one sentence:** define a method for creating an object, and let **subclasses decide which class** to instantiate.

**Category:** creational · **Also known as:** Virtual Constructor

## The problem

Your shop sends a notification when an order is confirmed. It started with email:

```java
public void notify(Order order) {
    String message = "Order " + order.id() + " confirmed";
    EmailChannel channel = new EmailChannel(smtpClient);   // ❌ hard-coded class
    channel.send(message);
}
```

Then marketing asked for SMS. Then push notifications. Then WhatsApp. Each time someone edits this method and adds another `if`. The common logic (build the message, log it, send it) gets mixed with the decision **"which class do I create?"**.

## The solution

Separate the two things:

- The **common algorithm** stays in a base class (the **creator**).
- The **creation** moves into a method, the **factory method**, that subclasses override.

![The notify() machine stays the same; each subclass plugs a different channel into the createChannel() slot](factory-method.svg)

## The structure

Four roles: **Product** (interface), **Concrete products**, **Creator** (declares the factory method) and **Concrete creators** (implement it). Press **Play**:

```widget
{ "type": "uml", "src": "factory-method-uml.json" }
```

## See it in action

What happens at runtime when the order service notifies a customer who prefers SMS:

```widget
{ "type": "flow", "src": "factory-method-flow.json" }
```

## Example: notifications

```java
// Product
public interface Channel {
    void send(String message);
}

// Concrete products
public class EmailChannel implements Channel {
    public void send(String message) { /* SMTP */ }
}

public class SmsChannel implements Channel {
    public void send(String message) { /* SMS provider API */ }
}

// Creator
public abstract class Notifier {

    public void notify(Order order) {                 // the common algorithm
        String message = "Order " + order.id() + " confirmed";
        log.info("Sending: {}", message);
        createChannel().send(message);                // ← calls the factory method
    }

    protected abstract Channel createChannel();       // ← the factory method
}

// Concrete creators
public class EmailNotifier extends Notifier {
    protected Channel createChannel() { return new EmailChannel(); }
}

public class SmsNotifier extends Notifier {
    protected Channel createChannel() { return new SmsChannel(); }
}
```

Adding WhatsApp = `WhatsAppChannel` + `WhatsAppNotifier`. **No existing class changes** (Open/Closed principle).

> **Bonus:** the factory method doesn't have to be abstract. It can have a default implementation (e.g. email) that subclasses override only when they need something different.

## Factory Method, simple factory and static factory methods

The word "factory" is used for three different things. Don't mix them up in an interview:

| | GoF Factory Method | Simple factory | Static factory method |
| --- | --- | --- | --- |
| What it is | An overridable method; **subclasses** choose the class | A class with a `create(type)` method, usually a `switch` | A static method instead of a constructor |
| Uses inheritance | ✅ | ❌ | ❌ |
| New type means… | New subclass | Edit the `switch` | Depends |
| Examples | `Collection.iterator()` | `ChannelFactory.create("sms")` | `List.of()`, `LocalDate.of()`, `Optional.empty()` |

A modern Java **simple factory** with a map of suppliers is often enough:

```java
private static final Map<ChannelType, Supplier<Channel>> CHANNELS = Map.of(
        ChannelType.EMAIL, EmailChannel::new,
        ChannelType.SMS,   SmsChannel::new);

public static Channel create(ChannelType type) {
    return CHANNELS.get(type).get();
}
```

## In Java and Spring

- **`Collection.iterator()`**: the textbook factory method. `ArrayList`, `HashSet` and `TreeMap.keySet()` each create their own `Iterator`.
- **`@Bean` methods**: factory methods that Spring calls to create beans.

  ```java
  @Bean
  Channel channel(NotificationProperties props) {
      return props.useSms() ? new SmsChannel() : new EmailChannel();
  }
  ```

- **`FactoryBean<T>`**: a Spring bean whose job is to produce another object (used internally for JPA repositories, proxies…).
- **In Spring, you can often skip the subclasses:** make every channel a `@Component`, inject `Map<String, Channel>` and pick by bean name.

## Advantages

- **Decoupling:** the creator works with the `Channel` interface, never with concrete classes.
- **Open/Closed:** new products are new classes.
- **Single place for creation:** the knowledge of "which class" lives in one method per subclass.
- **Reuses the common algorithm** in the base class.

## Disadvantages

- **More classes:** often one creator subclass per product (parallel hierarchies).
- **Inheritance-based:** if the creator already extends something else, or the logic is simple, composition (inject a `Supplier<Channel>`) is lighter.
- **Overkill for 2 stable types:** a simple `switch` is easier to read.

## When to use it

- ✅ A class has a **fixed algorithm** but the **object it works with** varies by subclass.
- ✅ Frameworks and libraries: you let users extend your class and decide what to create.
- ✅ You want to localize "which class to instantiate" in one overridable place.
- ❌ The variants don't need different subclasses: prefer a simple factory, a map of suppliers or Spring injection.

## Common mistakes

1. Calling the factory method from the creator's **constructor** (the subclass isn't fully initialized yet).
2. Making the factory method **public** when only subclasses should use it.
3. Confusing it with **Abstract Factory** (that one creates *families* of objects; next topic).
4. Creating a subclass per product when a `Map<Type, Supplier<…>>` would do.

## Related patterns

- **Template Method:** Factory Method is often a step of a template method (here, `notify()`).
- **Abstract Factory:** usually implemented with several factory methods.
- **Prototype:** an alternative that creates objects by copying instead of subclassing.

## Key takeaways

- The **creator** has the common logic; **subclasses** choose the concrete product.
- Clients depend on the **product interface**, not on concrete classes.
- New product = new classes, **no edits** (OCP).
- `Collection.iterator()` and Spring's `@Bean` methods are factory methods you already use.
- For simple cases, a **simple factory** or a map of suppliers is fine.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
