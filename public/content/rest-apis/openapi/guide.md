# OpenAPI & Swagger

> **In one sentence:** **OpenAPI** is the standard contract that describes your HTTP API; with **springdoc** it is generated from your Spring code, displayed in **Swagger UI**, and used to generate clients and catch breaking changes.

## The problem

API documentation written by hand (a wiki, a Word file, a PDF) is **out of date the day after** it's written. The front end copies DTOs by hand, guesses error formats, and discovers your changes in production.

## The solution

Describe the API in a **machine-readable contract**, and generate it **from the code**, so it can't drift:

![Controller code on the left; springdoc generates the spec; Swagger UI on the right lists every endpoint and lets you try one](openapi.svg)

| Term | What it is |
| --- | --- |
| **OpenAPI** | The **specification**: a JSON/YAML document describing paths, methods, parameters, schemas, responses and security (version 3.x) |
| **Swagger** | A family of **tools** around it: Swagger UI (interactive docs), Swagger Editor, Codegen |
| **springdoc-openapi** | The library that **generates** the OpenAPI document from a Spring Boot 3 app |

> The spec was called "Swagger" until version 2. Since version 3 it's **OpenAPI**, and "Swagger" is the tooling.

## Setup: one dependency

```xml
<dependency>
    <groupId>org.springdoc</groupId>
    <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
    <version>2.8.x</version>
</dependency>
```

Start the app and open:

- `http://localhost:8080/v3/api-docs` → the OpenAPI document (JSON; `/v3/api-docs.yaml` for YAML)
- `http://localhost:8080/swagger-ui.html` → the interactive UI

springdoc already knows your mappings, parameters, records (field names and types) and even your **Bean Validation** rules (`@NotBlank` → `required`, `@Max(100)` → `maximum: 100`).

## See it in action

```widget
{ "type": "http", "src": "openapi-http.json" }
```

## From code to everything else

```widget
{ "type": "flow", "src": "openapi-flow.json" }
```

## Making the docs great

The generated spec is correct; a few annotations make it **useful**:

```java
@Tag(name = "orders", description = "Create and manage customer orders")
@RestController
@RequestMapping("/api/orders")
public class OrderController {

    @Operation(summary = "Get an order by id",
               description = "Returns the order with its items and current status.")
    @ApiResponse(responseCode = "200", description = "The order")
    @ApiResponse(responseCode = "404", description = "Order not found",
                 content = @Content(schema = @Schema(implementation = ProblemDetail.class)))
    @GetMapping("/{id}")
    public OrderDto get(@Parameter(description = "Order id", example = "42") @PathVariable long id) { … }
}

public record CreateOrderRequest(
        @Schema(description = "Customer placing the order", example = "7") @NotNull Long customerId,
        @Schema(example = "ana@mail.com") @Email String email) { }
```

```java
@Configuration
@OpenAPIDefinition(info = @Info(title = "Orders API", version = "1.4.0",
                                contact = @Contact(name = "Orders team", email = "orders@shop.com")))
@SecurityScheme(name = "bearerAuth", type = SecuritySchemeType.HTTP, scheme = "bearer", bearerFormat = "JWT")
class OpenApiConfig { }

// On a controller or method: shows the 'Authorize' button in Swagger UI
@SecurityRequirement(name = "bearerAuth")
```

| Annotation | Documents |
| --- | --- |
| `@Tag` | A group of endpoints |
| `@Operation` | One endpoint: summary, description |
| `@Parameter` | A path/query/header parameter |
| `@ApiResponse` | A possible status code and its body |
| `@Schema` | A DTO or field: description, example, format |
| `@SecurityScheme` / `@SecurityRequirement` | How to authenticate |
| `@Hidden` | Exclude an endpoint from the docs |

## Code-first vs. contract-first

| | Code-first (springdoc) | Contract-first (openapi-generator) |
| --- | --- | --- |
| You write first | Java controllers | The `openapi.yaml` |
| The other side | Spec generated from code | Server interfaces/DTOs generated from the spec |
| Pros | Fast, no duplication, always in sync | Agreement before coding; front and back work in parallel |
| Cons | The contract appears after the code | Generated code to manage; tooling setup |
| Good for | Internal APIs, small teams | Public/partner APIs, many consumers |

## Using the contract

- **Generate clients:** `openapi-generator` creates typed clients (TypeScript, Java, Kotlin…). The front end stops writing DTOs by hand.
- **Import into Postman/Insomnia** to get a ready collection.
- **Contract checks in CI:** compare the new spec with the published one (`openapi-diff`, `oasdiff`) and **fail the build on breaking changes**.
- **Mock servers** (Prism) from the spec, so the front end can start before the backend is ready.

## In production

```yaml
# application-prod.yml
springdoc:
  swagger-ui:
    enabled: false        # or protect it with Spring Security
  api-docs:
    enabled: false        # unless partners need it
```

Swagger UI exposes your whole API surface. Keep it in dev/staging, or behind authentication.

## Common mistakes

1. Using **springfox** (abandoned; doesn't support Spring Boot 3).
2. Leaving Swagger UI open to the internet in production.
3. Not documenting **error responses** (clients only see the happy path).
4. Generic DTO names (`Request`, `Response`) that collide in the schema list.
5. Returning `Map<String, Object>` or `ResponseEntity<?>`: the spec can't describe them.

## Key takeaways

- **OpenAPI** = the contract; **Swagger UI** = the interactive viewer; **springdoc** = the generator for Spring.
- One dependency gives you `/v3/api-docs` and `/swagger-ui.html`.
- Add `@Operation`, `@ApiResponse`, `@Schema` examples and security for **useful** docs.
- Use the spec to **generate clients**, **mock**, and **block breaking changes** in CI.
- Disable or protect the UI in **production**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
