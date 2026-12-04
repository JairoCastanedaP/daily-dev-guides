# Validación

> **En una frase:** declara las reglas de tus DTOs de petición con anotaciones de **Bean Validation**, actívalas con **`@Valid`**, devuelve **400 con todos los errores por campo**, y deja las reglas que necesitan datos (stock, duplicados) en el **servicio** como **409/422**.

## ¿Por qué validar en el borde?

Sin validación, los datos malos viajan hasta el fondo de tu sistema: un ID de cliente `null` llega a la base de datos, una cantidad negativa llega a la factura, un email sin `@` llega al servidor de correo. Validar **en el borde** de la API significa:

- El cliente recibe una respuesta **clara e inmediata** (por campo).
- Tu controlador y tus servicios pueden **confiar** en su entrada.
- Nada de llamadas a la base de datos ni efectos secundarios para peticiones que estaban mal desde el principio.

![Cada campo de la petición pasa por el validador; los campos inválidos producen una respuesta 400 con la lista de errores](validation-gate.es.svg)

## Declarar las reglas

Agrega el starter y luego anota el record de la petición:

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
        @NotEmpty List<@Valid ItemRequest> items,      // @Valid se propaga a cada ítem
        @Size(max = 200) String notes) { }

public record ItemRequest(
        @NotBlank @Pattern(regexp = "SKU-\\d+") String sku,
        @Positive @Max(100) int qty) { }
```

```java
@PostMapping("/api/orders")
public ResponseEntity<OrderDto> create(@Valid @RequestBody CreateOrderRequest request) {
    // solo se ejecuta si TODAS las restricciones pasaron
}
```

## Las restricciones más usadas

| Anotación | Válido cuando… | Ejemplo |
| --- | --- | --- |
| `@NotNull` | no es `null` | IDs, enums |
| `@NotEmpty` | no es null y tamaño > 0 | listas, strings |
| `@NotBlank` | string con al menos un carácter que no sea espacio | nombres, textos |
| `@Size(min, max)` | longitud/tamaño en rango | `@Size(max = 200)` |
| `@Min` / `@Max` | número en rango | `@Max(100)` |
| `@Positive` / `@PositiveOrZero` | > 0 / ≥ 0 | cantidades, montos |
| `@Email` | email bien formado | |
| `@Pattern(regexp)` | coincide con un regex | SKUs, códigos |
| `@Past` / `@Future` / `@PastOrPresent` | fecha relativa a hoy | fecha de nacimiento, vencimiento |
| `@AssertTrue` | el booleano es true | términos aceptados |
| `@Digits(integer, fraction)` | formato numérico | dinero |
| `@Valid` | propagar a un objeto o lista anidada | ítems, dirección |

> `"   "` pasa `@NotEmpty` pero falla `@NotBlank`. Para textos, prefiere `@NotBlank`.

## Míralo en acción

```widget
{ "type": "http", "src": "validation-http.json" }
```

## Dónde ocurre la validación

```widget
{ "type": "flow", "src": "validation-flow.json" }
```

## Devolver errores útiles

Cuando `@Valid` falla, Spring lanza `MethodArgumentNotValidException` **antes** de que se ejecute tu método. Conviértela en una respuesta limpia en un solo lugar global:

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

`ProblemDetail` (RFC 9457) es el formato de error estándar; lo estudiarás a fondo en **Manejo de errores**.

## Validar parámetros de query y path variables

```java
@GetMapping("/api/orders")
public Page<OrderSummary> list(@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
                               @RequestParam(defaultValue = "0") @PositiveOrZero int page) { … }
```

Desde Spring 6.1 (Boot 3.2), la **validación de métodos integrada** aplica estas restricciones a `@RequestParam`/`@PathVariable` y reporta una `HandlerMethodValidationException` → 400. (En versiones anteriores, agrega `@Validated` a la clase del controlador.)

## Restricciones personalizadas

### Un campo: `@ValidSku`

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
        return value == null || value.matches("SKU-\\d{1,8}");     // el null es trabajo de @NotNull
    }
}
```

### Varios campos: "to debe ser posterior a from"

```java
@ValidDateRange                                   // a nivel de clase: ve todo el objeto
public record ReportRequest(@NotNull LocalDate from, @NotNull LocalDate to) { }

public class DateRangeValidator implements ConstraintValidator<ValidDateRange, ReportRequest> {
    public boolean isValid(ReportRequest r, ConstraintValidatorContext ctx) {
        return r.from() == null || r.to() == null || !r.to().isBefore(r.from());
    }
}
```

### Grupos (úsalos con moderación)

```java
public record ProductRequest(@Null(groups = OnCreate.class) @NotNull(groups = OnUpdate.class) Long id,
                             @NotBlank String name) { }

public ProductDto update(@Validated(OnUpdate.class) @RequestBody ProductRequest request) { … }
```

Dos records separados (`CreateProductRequest`, `UpdateProductRequest`) suelen ser más claros que los grupos.

## Dos capas: formato vs. reglas de negocio

| | Bean Validation (borde) | Dominio / servicio |
| --- | --- | --- |
| Revisa | La **forma** de la petición | Si tiene sentido **ahora** |
| ¿Necesita datos? | ❌ | ✅ (base de datos, otros servicios) |
| Ejemplos | obligatorio, longitud, email, rangos, regex | stock disponible, email único, límite de crédito, pedido no enviado aún |
| Estado | **400** con errores por campo | **409 Conflict** / **422 Unprocessable** |
| Cómo | Anotaciones + `@Valid` | `if (…) throw new OutOfStockException(…)` |

## Errores comunes

1. Olvidar `@Valid` → las anotaciones se ignoran en silencio.
2. Olvidar `@Valid` en objetos/listas anidados → los campos anidados nunca se revisan.
3. Falta `spring-boot-starter-validation` → las anotaciones compilan pero no hacen nada.
4. Poner consultas a la base de datos en un `ConstraintValidator` (lento, consultas ocultas).
5. Devolver solo el primer error en lugar de todos.
6. Usar `400` para reglas de negocio que dependen del estado actual.

## Puntos clave

- Anota los records de petición con **restricciones**; actívalas con **`@Valid`** (y `@Valid` en las partes anidadas).
- Entrada inválida → **400** con **todos los errores por campo**, antes de que se ejecute tu controlador.
- **Restricciones personalizadas** para formatos; **a nivel de clase** para reglas entre campos.
- Formato en el **borde** (400); reglas de negocio en el **servicio** (409/422).

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
