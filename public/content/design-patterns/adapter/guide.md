# Adapter

> **In one sentence:** convert the interface of an existing class into the interface your code expects, so two incompatible pieces can work together.

**Category:** structural · **Also known as:** Wrapper

## The problem

Your checkout depends on a clean interface that you designed:

```java
public interface PaymentGateway {
    PaymentResult charge(Order order);
}
```

Now the business wants **PayPal**. Their SDK is great, but it speaks a different language:

```java
// Third-party code: you can't change it
public class PayPalClient {
    public PayPalResponse makePayment(String payerEmail, double amountUsd) { … }
}
```

Different method name, an email instead of an order, a `double` instead of `Money`, a `String` status instead of your enum, and its own exceptions. You could change `CheckoutService` to call PayPal directly… and then do it again for the next provider, and the next.

## The solution

Write a small class that **implements your interface** and **wraps the SDK**. It translates every call on the way in, and every result (and exception) on the way out. Like a travel plug adapter: neither the socket nor the plug changes.

![A PayPal plug with round pins doesn't fit the PaymentGateway socket until an adapter is placed between them](adapter.svg)

## The structure

Four roles: **Target** (the interface the client expects), **Adaptee** (the incompatible class), **Adapter** (implements the target, wraps the adaptee) and **Client**. Press **Play**:

```widget
{ "type": "uml", "src": "adapter-uml.json" }
```

## See it in action

```widget
{ "type": "flow", "src": "adapter-flow.json" }
```

## Example: a PayPal adapter

```java
@Component
@ConditionalOnProperty(name = "payments.provider", havingValue = "paypal")
public class PayPalAdapter implements PaymentGateway {

    private final PayPalClient client;
    private final CurrencyConverter converter;

    public PayPalAdapter(PayPalClient client, CurrencyConverter converter) {
        this.client = client;
        this.converter = converter;
    }

    @Override
    public PaymentResult charge(Order order) {
        try {
            double usd = converter.toUsd(order.total()).doubleValue();     // translate IN
            PayPalResponse response = client.makePayment(order.customerEmail(), usd);
            return toResult(response);                                     // translate OUT
        } catch (PayPalException e) {
            throw new PaymentException("PayPal payment failed", e);        // translate errors
        }
    }

    private PaymentResult toResult(PayPalResponse response) {
        return switch (response.status()) {
            case "COMPLETED" -> PaymentResult.APPROVED;
            case "PENDING"   -> PaymentResult.PENDING;
            default          -> PaymentResult.DECLINED;
        };
    }
}
```

`CheckoutService` doesn't change at all. It still receives a `PaymentGateway`.

> **Golden rule:** an adapter **only translates**. No business decisions ("if the order is over $1,000, ask for 3DS…") inside it. Those belong to the domain.

## Object adapter vs. class adapter

| | Object adapter ✅ | Class adapter |
| --- | --- | --- |
| How | **Wraps** the adaptee (composition) | **Extends** the adaptee and implements the target (inheritance) |
| Works with `final` classes | ✅ | ❌ |
| Adapts subclasses of the adaptee | ✅ | ❌ |
| Can override adaptee behavior | ❌ | ✅ |

In Java, the **object adapter** is almost always the right choice.

## Adapters you already use

| Where | What it adapts |
| --- | --- |
| `Arrays.asList(array)` | An array → a `List` |
| `new InputStreamReader(inputStream, UTF_8)` | Bytes (`InputStream`) → characters (`Reader`) |
| `Collections.enumeration(list)` | A `Collection` → an old `Enumeration` |
| Spring MVC `HandlerAdapter` | Very different handlers → one way to call them from `DispatcherServlet` |
| Spring `MessageListenerAdapter` | Any POJO method → a JMS `MessageListener` |
| **Hexagonal architecture** | A **driven adapter** implements a port by calling JPA, Kafka, an HTTP API… |

> If you studied **hexagonal architecture**, you've already seen this pattern: ports are target interfaces and every infrastructure class is an adapter.

## Advantages

- **Reuse** existing or third-party code without modifying it.
- **Isolation:** vendor types and exceptions stay inside one class; the domain stays clean.
- **Single Responsibility:** the translation lives in one place.
- **Open/Closed:** a new provider = a new adapter.
- **Testable:** the client can be tested with a fake target; the adapter with a fake adaptee.

## Disadvantages

- **One more class** (and sometimes mapping code that feels repetitive).
- **Leaky abstractions:** if the target is designed too closely around one provider, the next adapter will be awkward.
- **Performance cost** if the translation is heavy (big object conversions on every call).

## When to use it

- ✅ Integrating **third-party SDKs** and **external APIs**.
- ✅ Wrapping **legacy code** you can't or don't want to touch.
- ✅ Implementing **ports** in hexagonal/clean architecture.
- ✅ Supporting **several providers** behind one interface.
- ❌ When you own both sides and can simply change one of them.

## Common mistakes

1. Letting adaptee types leak through the target (`PayPalResponse charge(Order)`).
2. Rethrowing the vendor's exceptions instead of mapping them.
3. Putting business logic in the adapter.
4. Designing the target interface as a copy of the first vendor's API.
5. Building an adapter for code you own and could simply refactor.

## Related patterns

- **Facade:** defines a *new, simpler* interface for a subsystem; Adapter makes an *existing* interface fit an *expected* one.
- **Decorator:** keeps the *same* interface and adds behavior; Adapter *changes* the interface.
- **Proxy:** keeps the *same* interface and controls access.

## Key takeaways

- Adapter = **"make it fit"**: target interface + wrapped adaptee.
- It translates **calls, types, results and exceptions**, and nothing else.
- Prefer **object adapters** (composition).
- Hexagonal architecture is built on adapters.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
