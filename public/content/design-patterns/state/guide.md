# State

> **In one sentence:** let an object **change its behavior when its internal state changes**, by delegating each action to an object that represents its **current state**.

**Category:** behavioral · **Also known as:** Objects for States

## The problem

An order has a life cycle: CREATED → PAID → SHIPPED → DELIVERED, and it can be CANCELLED along the way. The usual first version:

```java
public void ship() {
    switch (status) {
        case CREATED   -> throw new IllegalStateException("Pay the order first");
        case PAID      -> { shipping.create(this); status = SHIPPED; }
        case SHIPPED, DELIVERED -> throw new IllegalStateException("Already shipped");
        case CANCELLED -> throw new IllegalStateException("Order cancelled");
    }
}

public void cancel() {
    switch (status) { … }      // another switch
}
public void pay()     { switch (status) { … } }
public void deliver() { switch (status) { … } }
public void refund()  { switch (status) { … } }
```

Every method repeats a `switch` on the status. The rules of **one** state are spread across **all** methods. When the business adds ON_HOLD, you must update every switch… and forgetting one ships orders that should be on hold.

## The solution

Turn each state into a **class** with one method per event (`pay`, `ship`, `deliver`, `cancel`). The order (the **context**) keeps a reference to its current state object and **delegates** every action to it. Each state knows what is allowed and **moves the order to the next state** (the transition). Everything else throws a clear error.

![An order token moves from CREATED to PAID, SHIPPED and DELIVERED; ship() while CREATED flashes red and is rejected](state.svg)

## The structure

Press **Play**:

```widget
{ "type": "uml", "src": "state-uml.json" }
```

## See it in action

The state machine of an order, transition by transition:

```widget
{ "type": "flow", "src": "state-flow.json" }
```

## Example 1: state classes

```java
public interface OrderState {
    default void pay(Order o)     { throw notAllowed("pay"); }
    default void ship(Order o)    { throw notAllowed("ship"); }
    default void deliver(Order o) { throw notAllowed("deliver"); }
    default void cancel(Order o)  { throw notAllowed("cancel"); }
    String name();

    private IllegalStateException notAllowed(String action) {
        return new IllegalStateException("Can't " + action + " an order in state " + name());
    }
}

class CreatedState implements OrderState {
    public void pay(Order o)    { o.charge(); o.changeState(new PaidState()); }
    public void cancel(Order o) { o.changeState(new CancelledState()); }
    public String name()        { return "CREATED"; }
}

class PaidState implements OrderState {
    public void ship(Order o)   { o.createShipment(); o.changeState(new ShippedState()); }
    public void cancel(Order o) { o.refund(); o.changeState(new CancelledState()); }   // same event, different behavior
    public String name()        { return "PAID"; }
}

class ShippedState implements OrderState {
    public void deliver(Order o) { o.changeState(new DeliveredState()); }
    public String name()         { return "SHIPPED"; }      // cancel() → default → exception
}

public class Order {
    private OrderState state = new CreatedState();

    public void pay()     { state.pay(this); }
    public void ship()    { state.ship(this); }
    public void deliver() { state.deliver(this); }
    public void cancel()  { state.cancel(this); }

    void changeState(OrderState next) { this.state = next; }
}
```

Default methods that throw make each state class tiny: it only writes **what is allowed**.

## Example 2: a state machine with an enum (compact and easy to persist)

```java
public enum OrderStatus {
    CREATED   { OrderStatus pay()    { return PAID; }
                OrderStatus cancel() { return CANCELLED; } },
    PAID      { OrderStatus ship()   { return SHIPPED; }
                OrderStatus cancel() { return CANCELLED; } },
    SHIPPED   { OrderStatus deliver() { return DELIVERED; } },
    DELIVERED,
    CANCELLED;

    OrderStatus pay()     { throw invalid("pay"); }
    OrderStatus ship()    { throw invalid("ship"); }
    OrderStatus deliver() { throw invalid("deliver"); }
    OrderStatus cancel()  { throw invalid("cancel"); }

    private IllegalStateException invalid(String action) {
        return new IllegalStateException("Can't " + action + " when " + this);
    }
}

@Entity
class Order {
    @Enumerated(EnumType.STRING)
    private OrderStatus status = OrderStatus.CREATED;      // stored as 'PAID', 'SHIPPED'…

    public void ship() {
        status = status.ship();          // throws if not allowed
        shipments.create(this);
    }
}
```

> **Which one?** The **enum** is perfect for transitions and persistence. Use **state classes** when each state has a lot of behavior or needs dependencies (services, repositories). For large workflows with guards, events and persistence, look at **Spring Statemachine**.

## State vs. Strategy

They look identical in UML. The difference is the dynamics:

| | State | Strategy |
| --- | --- | --- |
| Who changes the object | The **states themselves** (transitions) | The **client** / configuration |
| Do they know each other? | Yes: a state creates the next one | No: strategies are independent |
| Changes during the object's life | Constantly, as events happen | Rarely, or once |
| Models | A **life cycle** / state machine | An interchangeable **algorithm** |

## Advantages

- **No repeated switches:** the rules of each state live in one class.
- **Explicit life cycle:** reading `PaidState` tells you everything a paid order can do.
- **Invalid transitions are impossible to miss:** they throw clear errors.
- **Open/Closed:** a new state is a new class (plus the transitions that lead to it).
- **Testable:** one test class per state, including the forbidden actions.

## Disadvantages

- **More classes** for simple life cycles (an enum may be enough).
- **Transitions are spread** across the state classes; draw the state machine in the docs.
- **Persistence:** you store a status name and must rebuild the state object.

## When to use it

- ✅ An object with a clear **life cycle**: orders, payments, invoices, tickets, subscriptions, documents (draft → review → published).
- ✅ Many methods with `if/switch` on the same status field.
- ✅ The same action must behave **differently** depending on the state.
- ❌ Two states with trivial rules: a boolean or a small enum is fine.

## Common mistakes

1. Changing the status field from outside (`order.setStatus(SHIPPED)`), skipping the rules.
2. Silently ignoring invalid actions instead of throwing.
3. Forgetting final states (everything must be rejected there).
4. Putting side effects (emails, charges) in the wrong place: decide whether they belong to the transition or to an event listener.
5. Concurrency: two requests changing the state at the same time; use optimistic locking (`@Version`).

## Related patterns

- **Strategy:** same structure, different intent.
- **Observer:** publish an event on each transition (`OrderShipped`) so other modules react.
- **Singleton / Flyweight:** stateless state objects can be shared (that's what an enum does).

## Key takeaways

- State = **one class (or enum constant) per state**, the context **delegates** to the current one.
- **Transitions** are decided by the states; invalid actions **throw**.
- Use an **enum** for compact state machines; **classes** when states have rich behavior.
- Same shape as Strategy, different idea: a **life cycle**, not an algorithm.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
