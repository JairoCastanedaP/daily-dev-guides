# HTTP Fundamentals

> **In one sentence:** HTTP is a **stateless request–response protocol**: the client sends a method, a path, headers and maybe a body; the server answers with a status code, headers and maybe a body.

Every REST API is "just" HTTP used well. Before learning Spring annotations, you need to be fluent in the language they speak: **methods, status codes and headers**.

## The anatomy of a message

A request and a response have the same four parts. Only the first line changes:

![Anatomy of an HTTP request and response: start line, headers, blank line and body](anatomy.svg)

1. **Start line** — request: `METHOD /path HTTP/1.1`; response: `HTTP/1.1 STATUS Text`.
2. **Headers** — `Name: value` pairs with metadata (format, authentication, caching…).
3. **A blank line** — marks the end of the headers.
4. **Body** — optional: the data (JSON, a file, a form…).

## See it in action

Pick a tab and press **Play**. The envelope travels to the server with the request and comes back with the response, while each important line is highlighted:

```widget
{ "type": "http", "src": "methods-http.json" }
```

## The methods

| Method | Meaning | Safe | Idempotent | Body | Typical success |
| --- | --- | --- | --- | --- | --- |
| **GET** | Read a resource | ✅ | ✅ | ❌ | `200 OK` |
| **POST** | Create (or run an action) | ❌ | ❌ | ✅ | `201 Created` + `Location` |
| **PUT** | Replace the whole resource | ❌ | ✅ | ✅ | `200 OK` / `204` |
| **PATCH** | Change some fields | ❌ | ⚠️ depends | ✅ | `200 OK` |
| **DELETE** | Remove | ❌ | ✅ | ❌ | `204 No Content` |
| HEAD | Like GET, headers only | ✅ | ✅ | ❌ | `200 OK` |
| OPTIONS | Which methods are allowed (CORS preflight) | ✅ | ✅ | ❌ | `204` |

- **Safe:** it doesn't change server state. Browsers, crawlers and caches may call it freely.
- **Idempotent:** doing it **once or ten times leaves the server in the same state**. It's about the **state**, not the response: a second `DELETE` may return `404`, but the order is still gone.

> **Why idempotency matters:** networks fail. A mobile app that doesn't get an answer **retries**. Retrying a `PUT` or `DELETE` is harmless; retrying a `POST` can **charge a customer twice**. That's why payment APIs accept an `Idempotency-Key` header.

## The status codes

![Status code families: 1xx informational, 2xx success, 3xx redirection, 4xx client error, 5xx server error](status-codes.svg)

The ones you'll use every day:

| Code | When |
| --- | --- |
| `200 OK` | Successful read or update that returns data |
| `201 Created` | A POST created something; include `Location` |
| `204 No Content` | Success with nothing to return (DELETE, some PUTs) |
| `304 Not Modified` | The client's cached copy is still valid (ETag) |
| `400 Bad Request` | Malformed request or invalid data |
| `401 Unauthorized` | Not authenticated: missing or invalid token |
| `403 Forbidden` | Authenticated, but not allowed |
| `404 Not Found` | The resource doesn't exist |
| `409 Conflict` | The request conflicts with the current state (duplicate, version mismatch) |
| `422 Unprocessable Content` | Well-formed, but breaks business rules |
| `429 Too Many Requests` | Rate limit exceeded |
| `500 Internal Server Error` | An unexpected bug on the server |
| `503 Service Unavailable` | Overloaded or under maintenance; try later |

> **Never** return `200 OK` with `{ "error": "not found" }` in the body. Clients, gateways, monitoring and retries all rely on the status code.

## The headers you must know

| Header | Direction | Purpose |
| --- | --- | --- |
| `Content-Type` | both | Format of the body **being sent** (`application/json`) |
| `Accept` | request | Format the client **wants back** |
| `Authorization` | request | Credentials: `Bearer <token>` |
| `Location` | response | URL of the resource just created |
| `Cache-Control` | response | How long the response can be reused |
| `ETag` / `If-None-Match` | both | Versioning for caching (`304`) and concurrency (`If-Match` → `412`) |
| `Idempotency-Key` | request | Make retries of `POST` safe |
| `X-Request-Id` / `traceparent` | both | Follow one request across services in the logs |

## What happens behind one call

```widget
{ "type": "flow", "src": "request-journey.json" }
```

**Stateless** means the server doesn't remember you between requests: every request carries everything needed (the token, the language…). That's what makes it easy to put 10 servers behind a load balancer.

## HTTP in Spring (preview)

```java
@PostMapping("/api/orders")
public ResponseEntity<OrderDto> create(@RequestBody CreateOrderRequest request) {
    OrderDto created = orders.create(request);
    URI location = URI.create("/api/orders/" + created.id());
    return ResponseEntity.created(location).body(created);       // 201 + Location + body
}

@DeleteMapping("/api/orders/{id}")
@ResponseStatus(HttpStatus.NO_CONTENT)                            // 204
public void delete(@PathVariable long id) {
    orders.delete(id);
}
```

You'll see every annotation in detail in **Spring Web Annotations**.

## HTTP/1.1, HTTP/2 and HTTP/3

| Version | Key idea |
| --- | --- |
| HTTP/1.1 | Text messages, one request at a time per connection (keep-alive reuses it) |
| HTTP/2 | Binary frames, **many requests in parallel** over one connection, compressed headers |
| HTTP/3 | HTTP/2 ideas over **QUIC** (UDP): faster connections on bad mobile networks |

The methods, status codes and headers are **the same** in all of them.

## Common mistakes

1. Using `POST` for everything (`POST /getOrder`).
2. `200 OK` with an error in the body.
3. Confusing `401` and `403`.
4. Using `PUT` for partial updates (and wiping the fields you didn't send).
5. Retrying non-idempotent requests without an idempotency key.
6. Forgetting `Content-Type: application/json` and getting `415 Unsupported Media Type`.

## Key takeaways

- A message = **start line + headers + blank line + body**.
- **GET** reads, **POST** creates, **PUT** replaces, **PATCH** modifies, **DELETE** removes.
- **Safe** = read-only; **idempotent** = same final state if repeated.
- First digit of the status: **2 success · 3 redirect · 4 client's fault · 5 server's fault**.
- HTTP is **stateless**: every request carries its own context.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
