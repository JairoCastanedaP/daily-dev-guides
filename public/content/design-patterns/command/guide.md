# Command

> **In one sentence:** turn a request into an **object** that contains everything needed to run it, so you can **execute it later, queue it, log it, retry it or undo it**.

**Category:** behavioral · **Also known as:** Action, Transaction

## The problem

The admin panel lets product managers change prices and adjust stock. They asked for three things:

1. **Undo**: "I typed $1.200 instead of $12.000, and it was live for 10 minutes."
2. **Audit**: "Who changed this price, and when?"
3. **Scheduling and retries**: "Apply these 5,000 prices on Friday at midnight, and don't lose any if the server restarts."

With direct method calls (`catalog.setPrice(sku, price)`), the action happens and **disappears**. There's nothing to store, schedule, retry or reverse.

## The solution

Wrap each action in an object with a common interface (`execute()`, optionally `undo()`). The object keeps **the parameters** and, for undo, **the previous state**. An **invoker** runs the objects without knowing what they do, and because they are objects, it can keep them in a history, a queue or a table.

![Command cards pile onto a history stack as they execute; undo takes the top card off and the catalog price goes back](command.svg)

## The structure

Four roles: **Command** (interface), **Concrete commands**, **Receiver** (does the real work) and **Invoker** (runs, stores, undoes). Press **Play**:

```widget
{ "type": "uml", "src": "command-uml.json" }
```

## See it in action

```widget
{ "type": "flow", "src": "command-flow.json" }
```

## Example: undoable admin actions

```java
public interface Command {
    void execute();
    void undo();
    String description();                       // for the audit log / UI
}

public class ChangePriceCommand implements Command {
    private final Catalog catalog;              // the receiver
    private final String sku;
    private final Money newPrice;
    private Money oldPrice;                     // captured on execute, used on undo

    public ChangePriceCommand(Catalog catalog, String sku, Money newPrice) { … }

    public void execute() {
        oldPrice = catalog.priceOf(sku);
        catalog.setPrice(sku, newPrice);
    }

    public void undo() {
        catalog.setPrice(sku, oldPrice);
    }

    public String description() {
        return "Change price of %s from %s to %s".formatted(sku, oldPrice, newPrice);
    }
}

// The invoker
@Component
public class CommandBus {
    private final Deque<Command> history = new ArrayDeque<>();

    public void run(Command command) {
        command.execute();
        history.push(command);
        audit.log(command.description());
    }

    public void undoLast() {
        if (!history.isEmpty()) {
            Command last = history.pop();
            last.undo();
            audit.log("UNDO: " + last.description());
        }
    }
}

// The client
bus.run(new ChangePriceCommand(catalog, "SKU-1", Money.of(12_000)));
bus.undoLast();
```

> **Redo** is a second stack: `undoLast()` pushes the command onto `redoStack`, and `redo()` executes it again.

## Commands you already use: `Runnable` and `Callable`

Every time you submit a task to an executor, you're using the Command pattern:

```java
ExecutorService executor = Executors.newFixedThreadPool(4);   // the INVOKER
Runnable sendInvoices = () -> invoices.sendPending();          // the COMMAND
executor.submit(sendInvoices);                                 // queued, run later, in another thread
```

| Where | Command | Invoker |
| --- | --- | --- |
| `java.util.concurrent` | `Runnable`, `Callable` | `ExecutorService`, `ScheduledExecutorService` |
| Spring | `@Async` methods, `TaskScheduler` tasks | `TaskExecutor` |
| Swing / UI | `Action` (button and menu share one action) | Buttons, menus, shortcuts |
| CQRS / Axon | `PlaceOrderCommand` (a record) | Command bus → command handler |
| Messaging | A message in a queue ("do this") | The consumer |

## Command vs. Strategy

| | Command | Strategy |
| --- | --- | --- |
| Represents | **What** to do (an action, a request) | **How** to compute something (an algorithm) |
| Typical lifetime | Created per request, often **stored** | Usually long-lived, **reused** |
| Extra abilities | Queue, log, retry, schedule, **undo** | Swap the algorithm |

## Advantages

- **Decoupling:** the invoker doesn't know what the command does; the client doesn't know when it runs.
- **Undo/redo** with a history of command objects.
- **Queues, scheduling and retries:** commands can be stored and executed later.
- **Audit for free:** log every command.
- **Composite commands (macros):** a command that runs a list of commands.
- **Open/Closed:** new actions = new command classes.

## Disadvantages

- **More classes:** one per action (records and lambdas help).
- **Undo is hard to get right:** concurrent changes, actions that can't be reversed (sending an email, charging a card) need **compensating** commands instead.
- **Serialization** of stored commands requires care (versioning, references to entities).

## When to use it

- ✅ **Undo/redo**, history, macros.
- ✅ **Background jobs**, scheduling, queues, retries.
- ✅ **Audit** of user actions.
- ✅ Decoupling *who requests* from *who executes* (UI actions, CQRS).
- ❌ A simple direct call that never needs to be stored, delayed or reversed.

## Common mistakes

1. Undoing blindly, overwriting changes made in the meantime (check a version first).
2. Commands that contain business logic instead of delegating to the receiver.
3. Storing entities inside commands instead of IDs and values.
4. Unbounded history (memory leak): keep the last N commands.
5. Pretending irreversible actions can be undone.

## Related patterns

- **Memento:** stores the receiver's state to support undo.
- **Composite:** macro commands made of other commands.
- **Chain of Responsibility:** commands can travel through a chain of handlers.
- **Strategy:** similar shape, different intent.

## Key takeaways

- Command = **an action as an object**: parameters + `execute()` (+ `undo()`).
- The **invoker** runs commands without knowing them, so it can **queue, log, retry and undo**.
- `Runnable`/`Callable` + `ExecutorService` are commands + invoker.
- Undo needs the **previous state** and care with **concurrent changes**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
