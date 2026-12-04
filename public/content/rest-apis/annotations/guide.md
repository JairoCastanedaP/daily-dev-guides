# Spring Web Annotations

> **In one sentence:** with a handful of annotations, Spring maps each HTTP request to a Java method, **binds** the path, query string, headers and body to typed parameters, and **writes** your return value back as JSON with the right status.

## The map: which annotation reads what?

![A raw HTTP request on the left; arrows connect the path id, the query parameter, a header and the JSON body to @PathVariable, @RequestParam, @RequestHeader and @RequestBody](annotation-map.svg)

## A complete controller

```java
@RestController                                   // = @Controller + @ResponseBody on every method
@RequestMapping("/api/orders")                    // common prefix
public class OrderController {

    private final OrderService orders;

    public OrderController(OrderService orders) { this.orders = orders; }

    @GetMapping("/{id}")                                             // GET /api/orders/42
    public OrderDto get(@PathVariable long id) {
        return orders.find(id);                                      // 200 + JSON
    }

    @GetMapping                                                      // GET /api/orders?status=PAID&page=0
    public Page<OrderSummary> list(@RequestParam(required = false) OrderStatus status,
                                   Pageable pageable) {
        return orders.search(status, pageable);
    }

    @PostMapping                                                     // POST /api/orders
    public ResponseEntity<OrderDto> create(@RequestBody CreateOrderRequest request,
                                           @RequestHeader("X-Tenant-Id") String tenant) {
        OrderDto created = orders.create(tenant, request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);      // 201 + Location
    }

    @PatchMapping("/{id}")
    public OrderDto update(@PathVariable long id, @RequestBody UpdateOrderRequest request) {
        return orders.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)                           // 204, no body
    public void delete(@PathVariable long id) {
        orders.delete(id);
    }
}

// DTOs as records: immutable, concise, perfect for JSON
public record CreateOrderRequest(long customerId, List<ItemRequest> items) { }
public record OrderDto(long id, OrderStatus status, BigDecimal total) { }
```

## See it in action

Each tab shows one annotation receiving its part of the request:

```widget
{ "type": "http", "src": "controller-http.json" }
```

## What happens inside Spring MVC

```widget
{ "type": "flow", "src": "dispatcher-flow.json" }
```

> **Design pattern alert:** the `DispatcherServlet` is a **Front Controller**, the handler adapters are **Adapters**, and the message converters are **Strategies** chosen by `Content-Type` / `Accept`.

## The annotation cheat sheet

| Annotation | Where | What it does |
| --- | --- | --- |
| `@RestController` | class | Controller whose return values become the response body |
| `@RequestMapping("/api/orders")` | class / method | Path prefix (and optionally method, consumes, produces) |
| `@GetMapping`, `@PostMapping`, `@PutMapping`, `@PatchMapping`, `@DeleteMapping` | method | Map an HTTP method + path |
| `@PathVariable` | parameter | A segment of the path: `/orders/{id}` |
| `@RequestParam` | parameter | A query-string parameter: `?status=PAID` (`required`, `defaultValue`) |
| `@RequestBody` | parameter | The body, converted from JSON (Jackson) |
| `@RequestHeader` | parameter | A header: `@RequestHeader("X-Tenant-Id")` |
| `@CookieValue` | parameter | A cookie |
| `@ModelAttribute` | parameter | Binds several query params to one object (`SearchFilter filter`) |
| `@ResponseStatus` | method / exception class | Fixed status code |
| `ResponseEntity<T>` | return type | Full control: status + headers + body |
| `@CrossOrigin` | class / method | Allow CORS from other origins (better: global config) |

### Useful extras

```java
@GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)    // only answers JSON
@PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)                     // only accepts JSON (else 415)

@GetMapping("/search")
public List<OrderSummary> search(@ModelAttribute OrderFilter filter) { … }   // ?status=PAID&from=…&to=…

@GetMapping("/{id}")
public ResponseEntity<OrderDto> get(@PathVariable long id) {
    return orders.findOptional(id)
            .map(ResponseEntity::ok)                                         // 200
            .orElse(ResponseEntity.notFound().build());                      // 404
}
```

## Errors you'll meet (and why)

| Status | Typical cause |
| --- | --- |
| `404 Not Found` | No mapping matches the path (or your code says so) |
| `405 Method Not Allowed` | The path exists, but not for that method (POST on a GET-only endpoint) |
| `415 Unsupported Media Type` | Missing or wrong `Content-Type` for `@RequestBody` |
| `406 Not Acceptable` | The client's `Accept` can't be produced |
| `400 Bad Request` | Malformed JSON, missing required `@RequestParam`, `"abc"` for a `long` path variable |

## Good practices

- **Thin controllers:** HTTP in, HTTP out. Business logic belongs in services.
- **DTOs, not entities:** never expose JPA entities (internal fields, lazy loading, accidental breaking changes).
- **Records** for request/response DTOs.
- **Constructor injection**, no `@Autowired` fields.
- **Consistent status codes:** `201` + `Location` for creations, `204` for deletions.
- Configure **CORS globally** (`WebMvcConfigurer`) instead of `@CrossOrigin` everywhere.

## Common mistakes

1. `@Controller` instead of `@RestController` → Spring looks for a view named like your return value.
2. Forgetting `@RequestBody` → the fields arrive empty/null.
3. Reading a JSON body with `@RequestParam`.
4. Returning entities with bidirectional relations → infinite JSON recursion.
5. Putting `try/catch` in every method instead of a global `@RestControllerAdvice` (next block).

## Key takeaways

- `@RestController` + `@XxxMapping` connect **HTTP method + path** to a Java method.
- `@PathVariable` (path), `@RequestParam` (query), `@RequestHeader` (headers), `@RequestBody` (JSON body).
- `ResponseEntity` for full control; `@ResponseStatus` for fixed codes.
- Everything goes through the **DispatcherServlet**; Jackson converts JSON both ways.
- Controllers stay **thin** and speak in **DTOs**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
