# Validation

> **In one sentence:** declare the rules of your request DTOs with **Bean Validation** annotations, trigger them with **`@Valid`**, return **400 with every field error**, and keep the rules that need data (stock, duplicates) in the **service** as **409/422**.

## Why validate at the edge?

Without validation, bad data travels deep into your system: a `null` customer ID reaches the database, a negative quantity reaches the invoice, an email without `@` reaches the mail server. Validating **at the edge** of the API means:

- The client gets a **clear, immediate** answer (per field).
- Your controller and services can **trust** their input.
- No database calls or side effects for requests that were wrong from the start.

![Each field of the request goes through the validator; invalid fields produce a 400 response listing the errors](validation-gate.svg)

## Declaring the rules

Add the starter, then annotate the request record:

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-validation</artifactId>
</dependency>
```

```java
public record CreateOrderRequest(
        @NotNull @Positive Long customerId,
        @NotBlank @Email String email,
        @NotEmpty List<@Valid ItemRequest> items,      // @Valid cascades into each item
        @Size(max = 200) String notes) { }

public record ItemRequest(
        @NotBlank @Pattern(regexp = "SKU-\\d+") String sku,
        @Positive @Max(100) int qty) { }
```

```java
@PostMapping("/api/orders")
public ResponseEntity<OrderDto> create(@Valid @RequestBody CreateOrderRequest request) {
    // only runs if EVERY constraint passed
}
```

## The most used constraints

| Annotation | Valid when… | Example |
| --- | --- | --- |
| `@NotNull` | not `null` | IDs, enums |
| `@NotEmpty` | not null and size > 0 | lists, strings |
| `@NotBlank` | string with at least one non-space char | names, texts |
| `@Size(min, max)` | length/size in range | `@Size(max = 200)` |
| `@Min` / `@Max` | number in range | `@Max(100)` |
| `@Positive` / `@PositiveOrZero` | > 0 / ≥ 0 | quantities, amounts |
| `@Email` | well-formed email | |
| `@Pattern(regexp)` | matches a regex | SKUs, codes |
| `@Past` / `@Future` / `@PastOrPresent` | date relative to now | birth date, expiration |
| `@AssertTrue` | boolean is true | accepted terms |
| `@Digits(integer, fraction)` | number format | money |
| `@Valid` | cascade into a nested object or list | items, address |

> `"   "` passes `@NotEmpty` but fails `@NotBlank`. For text, prefer `@NotBlank`.

## See it in action

```widget
{ "type": "http", "src": "validation-http.json" }
```

## Where validation happens

```widget
{ "type": "flow", "src": "validation-flow.json" }
```

## Returning useful errors

When `@Valid` fails, Spring throws `MethodArgumentNotValidException` **before** your method runs. Turn it into a clean response in one global place:

```java
@RestControllerAdvice
public class ValidationErrors {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail onInvalidBody(MethodArgumentNotValidException ex) {
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        problem.setTitle("Invalid request");
        Map<String, String> errors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors()
          .forEach(e -> errors.put(e.getField(), e.getDefaultMessage()));
        problem.setProperty("errors", errors);
        return problem;                       // 400, application/problem+json
    }
}
```

`ProblemDetail` (RFC 9457) is the standard error format; you'll study it in depth in **Error Handling**.

## Validating query params and path variables

```java
@GetMapping("/api/orders")
public Page<OrderSummary> list(@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
                               @RequestParam(defaultValue = "0") @PositiveOrZero int page) { … }
```

Since Spring 6.1 (Boot 3.2), **built-in method validation** applies these constraints to `@RequestParam`/`@PathVariable` and reports a `HandlerMethodValidationException` → 400. (In older versions, add `@Validated` to the controller class.)

## Custom constraints

### One field: `@ValidSku`

```java
@Target({ FIELD, PARAMETER, TYPE_USE })
@Retention(RUNTIME)
@Constraint(validatedBy = SkuValidator.class)
public @interface ValidSku {
    String message() default "must look like SKU-123";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}

public class SkuValidator implements ConstraintValidator<ValidSku, String> {
    public boolean isValid(String value, ConstraintValidatorContext ctx) {
        return value == null || value.matches("SKU-\\d{1,8}");     // null is @NotNull's job
    }
}
```

### Several fields: "to must be after from"

```java
@ValidDateRange                                   // class-level: sees the whole object
public record ReportRequest(@NotNull LocalDate from, @NotNull LocalDate to) { }

public class DateRangeValidator implements ConstraintValidator<ValidDateRange, ReportRequest> {
    public boolean isValid(ReportRequest r, ConstraintValidatorContext ctx) {
        return r.from() == null || r.to() == null || !r.to().isBefore(r.from());
    }
}
```

### Groups (use sparingly)

```java
public record ProductRequest(@Null(groups = OnCreate.class) @NotNull(groups = OnUpdate.class) Long id,
                             @NotBlank String name) { }

public ProductDto update(@Validated(OnUpdate.class) @RequestBody ProductRequest request) { … }
```

Two separate records (`CreateProductRequest`, `UpdateProductRequest`) are often clearer than groups.

## Two layers: format vs. business rules

| | Bean Validation (edge) | Domain / service |
| --- | --- | --- |
| Checks | The **shape** of the request | Whether it makes sense **now** |
| Needs data? | ❌ | ✅ (database, other services) |
| Examples | required, length, email, ranges, regex | stock available, unique email, credit limit, order not already shipped |
| Status | **400** with field errors | **409 Conflict** / **422 Unprocessable** |
| How | Annotations + `@Valid` | `if (…) throw new OutOfStockException(…)` |

## Common mistakes

1. Forgetting `@Valid` → the annotations are ignored silently.
2. Forgetting `@Valid` on nested objects/lists → nested fields are never checked.
3. Missing `spring-boot-starter-validation` → annotations compile but do nothing.
4. Putting database checks in a `ConstraintValidator` (slow, hidden queries).
5. Returning only the first error instead of all of them.
6. Using `400` for business rules that depend on the current state.

## Key takeaways

- Annotate request records with **constraints**; trigger them with **`@Valid`** (and `@Valid` on nested parts).
- Invalid input → **400** with **all field errors**, before your controller runs.
- **Custom constraints** for formats; **class-level** ones for cross-field rules.
- Format at the **edge** (400); business rules in the **service** (409/422).

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
