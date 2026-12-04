# Chain of Responsibility

> **In one sentence:** pass a request along a **chain of handlers**; each one either **handles (or rejects) it**, or **passes it to the next**, and the sender doesn't know which one will act.

**Category:** behavioral

## The problem

Before charging an order, the checkout validates it:

```java
public Result place(Order order) {
    if (!stock.isAvailable(order)) return Result.rejected("No stock");
    if (order.address().isIncomplete()) return Result.rejected("Bad address");
    if (fraudApi.score(order) > 80) return Result.rejected("Suspicious");       // paid API call
    if (order.isB2B() && credit.exceeds(order)) return Result.rejected("Credit limit");
    if (order.hasPromo() && !promos.isValid(order)) return Result.rejected("Promo expired");
    // … 300 lines later
    return payments.charge(order);
}
```

Every new rule edits this method. Reordering rules (to avoid calling the paid fraud API for orders without stock) means touching business code. Testing one rule means setting up all the others.

## The solution

Each rule becomes a **handler**: a small object that looks at the request and decides: **reject** (stop the chain) or **pass it on** to the next handler. The client sends the request to the **first** handler only. The chain can be reordered, extended or shortened without touching the client.

![A road with three checkpoints: order 1 passes them all and reaches payment; order 2 is stopped by the fraud checkpoint](chain.svg)

## The structure

Press **Play**:

```widget
{ "type": "uml", "src": "chain-uml.json" }
```

## See it in action

```widget
{ "type": "flow", "src": "chain-flow.json" }
```

## Example 1: classic linked handlers

```java
public interface OrderCheck {
    Result check(Order order);
}

public abstract class BaseCheck implements OrderCheck {
    private OrderCheck next;

    public OrderCheck linkWith(OrderCheck next) {     // returns next, so calls can be chained
        this.next = next;
        return next;
    }

    protected Result passToNext(Order order) {
        return next == null ? Result.ok() : next.check(order);
    }
}

public class FraudCheck extends BaseCheck {
    public Result check(Order order) {
        if (fraudApi.score(order) > 80) {
            return Result.rejected("Suspicious order");    // short-circuit
        }
        return passToNext(order);
    }
}

// Building the chain
BaseCheck chain = new StockCheck();
chain.linkWith(new FraudCheck())
     .linkWith(new CreditLimitCheck());

Result result = chain.check(order);
```

## Example 2: the Spring way (a list-based chain)

```java
public interface OrderCheck {
    Optional<String> rejectionReason(Order order);    // empty = OK
}

@Component @Order(1) class StockCheck       implements OrderCheck { … }   // cheap → first
@Component @Order(2) class AddressCheck     implements OrderCheck { … }
@Component @Order(3) class FraudCheck       implements OrderCheck { … }   // paid API → late
@Component @Order(4) class CreditLimitCheck implements OrderCheck { … }

@Service
public class OrderValidator {
    private final List<OrderCheck> checks;            // injected in @Order order

    public Result validate(Order order) {
        for (OrderCheck check : checks) {
            Optional<String> reason = check.rejectionReason(order);
            if (reason.isPresent()) return Result.rejected(reason.get());   // stop the chain
        }
        return Result.ok();
    }
}
```

New rule = **one new `@Component`**. Reordering = changing a number.

## The chain you use every day: servlet filters and Spring Security

```java
public class ApiKeyFilter extends OncePerRequestFilter {
    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if (!keys.isValid(req.getHeader("X-API-Key"))) {
            res.sendError(401);          // don't call the chain → the request STOPS here
            return;
        }
        chain.doFilter(req, res);        // pass it to the next filter (and finally the controller)
    }
}
```

**Spring Security** is literally a `SecurityFilterChain`: CORS → CSRF → authentication → authorization → … → your controller.

| Where | Chain |
| --- | --- |
| Servlet API | `Filter` + `FilterChain.doFilter()` |
| Spring Security | `SecurityFilterChain` (≈15 filters) |
| Spring MVC | `HandlerInterceptor.preHandle()` returning `false` stops the request |
| Spring WebFlux / Gateway | `WebFilter`, gateway `GatewayFilter` chains |
| `java.util.logging` | A logger passes records to its parent's handlers |
| Java itself | An exception travels up the call stack until a `catch` handles it |

## Chain of Responsibility vs. similar patterns

| | Chain of Responsibility | Decorator | Observer |
| --- | --- | --- | --- |
| Can stop the flow | ✅ any handler | ❌ always delegates | ❌ |
| Who processes | One (or several, until one stops) | Every layer | **All** observers |
| Typical use | Validation, filters, approvals | Adding behavior | Reacting to events |

## Advantages

- **Single Responsibility:** each handler checks one thing.
- **Open/Closed:** add, remove or reorder handlers without touching the client.
- **Short-circuit:** stop at the first rejection, saving work (and money).
- **Testable:** every handler is tested in isolation.

## Disadvantages

- **No guarantee of handling:** the request may reach the end without anyone dealing with it; define the default.
- **Order bugs:** the wrong order can skip important checks or waste expensive calls.
- **Debugging:** the flow is spread over many classes.
- **Performance:** very long chains add overhead on every request.

## When to use it

- ✅ A request must go through **several independent checks or processing steps**, and any of them can stop it.
- ✅ The set or order of handlers **changes** or is configured.
- ✅ **HTTP filters**, validation pipelines, approval workflows (manager → director → CFO), support escalation.
- ❌ Every step must always run and none can stop the flow: use a simple list or Decorator.

## Common mistakes

1. Forgetting to call the next handler (or `chain.doFilter()`), so valid requests silently stop.
2. Putting expensive handlers before cheap ones.
3. Handlers that depend on side effects of previous handlers without making it explicit.
4. No defined behavior when the end of the chain is reached.
5. Building the chain in many places.

## Related patterns

- **Decorator:** same linking structure, but always delegates.
- **Command:** requests passed along a chain are often command objects.
- **Composite:** a request can travel up a composite's parent chain.

## Key takeaways

- Chain = **handlers linked one after another**; each **handles/rejects** or **passes on**.
- The client knows **only the first link**.
- In Spring: `List<Handler>` + `@Order`, servlet filters, `SecurityFilterChain`.
- Put **cheap checks first** and define what happens at the **end of the chain**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
