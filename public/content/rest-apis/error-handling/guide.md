# Error Handling

> **In one sentence:** let services throw **meaningful domain exceptions**, translate them **in one global place** (`@RestControllerAdvice`) into the right **status code** and a standard **`ProblemDetail`** body, and never leak internals.

## The problem

```java
@GetMapping("/{id}")
public ResponseEntity<?> get(@PathVariable long id) {
    try {
        return ResponseEntity.ok(orders.find(id));
    } catch (OrderNotFoundException e) {
        return ResponseEntity.ok(Map.of("success", false, "msg", "not found"));    // 200?!
    } catch (Exception e) {
        return ResponseEntity.status(500).body(e.toString());                      // leaks internals
    }
}
```

Multiply this by 80 endpoints written by 6 people: every endpoint answers errors differently, some with `200`, some with plain text, some with stack traces. The front end needs a special case for each one.

## The solution

![Five different exceptions fall into one @RestControllerAdvice funnel and come out as ProblemDetail cards with 404, 409, 400, 409 and 500](exception-funnel.svg)

1. **Services throw domain exceptions** that describe *what* went wrong (`OrderNotFoundException`, `OutOfStockException`). They know nothing about HTTP.
2. **Controllers don't catch them.** They only describe the happy path.
3. **One `@RestControllerAdvice`** maps each exception to a status and a **`ProblemDetail`** (RFC 9457, `application/problem+json`).
4. **A catch-all handler** turns unexpected bugs into a generic `500` with a `traceId`, and logs the details.

## See it in action

```widget
{ "type": "http", "src": "errors-http.json" }
```

## The journey of an exception

```widget
{ "type": "flow", "src": "exception-flow.json" }
```

## Example: domain exceptions + global advice

```java
// Domain exceptions: meaningful names, no HTTP
public class OrderNotFoundException extends RuntimeException {
    public OrderNotFoundException(long id) { super("Order " + id + " does not exist"); }
}

public class OutOfStockException extends RuntimeException {
    private final String sku; private final int available;
    // constructor + getters
}

// The service only throws
public OrderDto find(long id) {
    return orders.findById(id).map(mapper::toDto)
                 .orElseThrow(() -> new OrderNotFoundException(id));
}
```

```java
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {   // also handles Spring's own exceptions

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(OrderNotFoundException.class)
    ProblemDetail notFound(OrderNotFoundException ex) {
        ProblemDetail p = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        p.setType(URI.create("https://api.shop.com/errors/order-not-found"));
        p.setTitle("Order not found");
        return p;
    }

    @ExceptionHandler(OutOfStockException.class)
    ProblemDetail outOfStock(OutOfStockException ex) {
        ProblemDetail p = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "%s: available %d".formatted(ex.sku(), ex.available()));
        p.setTitle("Not enough stock");
        p.setProperty("errorCode", "OUT_OF_STOCK");                  // custom properties
        p.setProperty("available", ex.available());
        return p;
    }

    @ExceptionHandler(Exception.class)                                // catch-all: last resort
    ProblemDetail unexpected(Exception ex) {
        String traceId = MDC.get("traceId");
        log.error("Unexpected error [traceId={}]", traceId, ex);      // full details in the LOGS
        ProblemDetail p = ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR,
                "Something went wrong. Please contact support.");     // nothing internal in the RESPONSE
        p.setTitle("Unexpected error");
        p.setProperty("traceId", traceId);
        return p;
    }
}
```

Spring picks the **most specific** `@ExceptionHandler` for the thrown type, so the catch-all only runs when nothing else matches.

> **Shortcut:** `spring.mvc.problemdetails.enabled=true` makes Spring's own errors (405, 415, malformed JSON, validation…) return `problem+json` too. Extending `ResponseEntityExceptionHandler` gives you the same and lets you customize them.

## The anatomy of a ProblemDetail

| Field | Meaning | Example |
| --- | --- | --- |
| `type` | URI identifying the **kind** of error (ideally a docs page) | `https://api.shop.com/errors/out-of-stock` |
| `title` | Short, human summary of the kind of error | `Not enough stock` |
| `status` | The HTTP status, repeated in the body | `409` |
| `detail` | Explanation of **this** occurrence | `SKU-1: requested 500, available 12` |
| `instance` | Where it happened | `/api/orders` |
| *custom* | Anything useful for clients | `errorCode`, `errors`, `traceId`, `available` |

## Exception → status cheat sheet

| Situation | Exception (example) | Status |
| --- | --- | --- |
| Malformed JSON | `HttpMessageNotReadableException` | 400 |
| Invalid fields | `MethodArgumentNotValidException` | 400 |
| Not authenticated / not allowed | `AuthenticationException` / `AccessDeniedException` | 401 / 403 |
| Resource doesn't exist | `OrderNotFoundException` | 404 |
| Wrong method / content type | `HttpRequestMethodNotSupportedException` / `HttpMediaTypeNotSupportedException` | 405 / 415 |
| Duplicate, wrong state, version conflict | `DuplicateEmailException`, `OptimisticLockingFailureException` | 409 |
| Business rule broken | `CreditLimitExceededException` | 422 (or 409) |
| A dependency is down | `PaymentProviderUnavailableException` | 503 (or 502) |
| A bug | anything else | 500 |

## Alternatives you'll see

```java
@ResponseStatus(HttpStatus.NOT_FOUND)                       // simple, but couples the domain to HTTP
public class OrderNotFoundException extends RuntimeException { … }

throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found");   // quick, but HTTP inside services

public class OrderNotFoundException extends ErrorResponseException { … }      // carries its own ProblemDetail
```

They work, but a **global advice + domain exceptions** keeps the business code free of HTTP concerns.

## Logging errors well

- **4xx:** client mistakes. Log at `INFO`/`WARN`, usually **without** stack trace (they're expected).
- **5xx:** your bugs or failing dependencies. Log at `ERROR` **with** stack trace and `traceId`; these trigger alerts.
- Add a **`traceId`** to every log line (Micrometer Tracing puts it in the MDC) and return it in 5xx responses so support can find the error in seconds.

## Common mistakes

1. `200 OK` with `"success": false`.
2. `try/catch` in every controller.
3. Returning exception messages or stack traces to clients.
4. `500` for things that are the client's fault (missing resource, invalid data).
5. Catching an exception in a `@Transactional` method and returning normally → **no rollback**.
6. Several error formats in the same API.

## Key takeaways

- Services throw **domain exceptions**; controllers don't catch them.
- One **`@RestControllerAdvice`** maps exceptions → **status + `ProblemDetail`**.
- `ProblemDetail` = `type`, `title`, `status`, `detail`, `instance` + your own properties.
- A **catch-all** returns a safe `500` with a `traceId`; details go to the **logs**.
- **One error format** for the whole API.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
