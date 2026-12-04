# Manejo de errores

> **En una frase:** deja que los servicios lancen **excepciones de dominio con significado**, tradúcelas **en un solo lugar global** (`@RestControllerAdvice`) al **código de estado** correcto y a un cuerpo estándar **`ProblemDetail`**, y nunca filtres detalles internos.

## El problema

```java
@GetMapping("/{id}")
public ResponseEntity<?> get(@PathVariable long id) {
    try {
        return ResponseEntity.ok(orders.find(id));
    } catch (OrderNotFoundException e) {
        return ResponseEntity.ok(Map.of("success", false, "msg", "not found"));    // ¿200?
    } catch (Exception e) {
        return ResponseEntity.status(500).body(e.toString());                      // filtra detalles internos
    }
}
```

Multiplica esto por 80 endpoints escritos por 6 personas: cada endpoint responde los errores de forma distinta, unos con `200`, otros con texto plano, otros con trazas. El front end necesita un caso especial para cada uno.

## La solución

![Cinco excepciones distintas caen en un embudo @RestControllerAdvice y salen como tarjetas ProblemDetail con 404, 409, 400, 409 y 500](exception-funnel.es.svg)

1. **Los servicios lanzan excepciones de dominio** que describen *qué* salió mal (`OrderNotFoundException`, `OutOfStockException`). No saben nada de HTTP.
2. **Los controladores no las atrapan.** Solo describen el camino feliz.
3. **Un `@RestControllerAdvice`** mapea cada excepción a un estado y un **`ProblemDetail`** (RFC 9457, `application/problem+json`).
4. **Un manejador comodín** convierte los bugs inesperados en un `500` genérico con un `traceId`, y registra los detalles en los logs.

## Míralo en acción

```widget
{ "type": "http", "src": "errors-http.json" }
```

## El viaje de una excepción

```widget
{ "type": "flow", "src": "exception-flow.json" }
```

## Ejemplo: excepciones de dominio + advice global

```java
// Excepciones de dominio: nombres con significado, sin HTTP
public class OrderNotFoundException extends RuntimeException {
    public OrderNotFoundException(long id) { super("Order " + id + " does not exist"); }
}

public class OutOfStockException extends RuntimeException {
    private final String sku; private final int available;
    // constructor + getters
}

// El servicio solo lanza
public OrderDto find(long id) {
    return orders.findById(id).map(mapper::toDto)
                 .orElseThrow(() -> new OrderNotFoundException(id));
}
```

```java
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {   // también maneja las excepciones propias de Spring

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
        p.setProperty("errorCode", "OUT_OF_STOCK");                  // propiedades personalizadas
        p.setProperty("available", ex.available());
        return p;
    }

    @ExceptionHandler(Exception.class)                                // comodín: último recurso
    ProblemDetail unexpected(Exception ex) {
        String traceId = MDC.get("traceId");
        log.error("Unexpected error [traceId={}]", traceId, ex);      // detalles completos en los LOGS
        ProblemDetail p = ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR,
                "Something went wrong. Please contact support.");     // nada interno en la RESPUESTA
        p.setTitle("Unexpected error");
        p.setProperty("traceId", traceId);
        return p;
    }
}
```

Spring elige el `@ExceptionHandler` **más específico** para el tipo lanzado, así que el comodín solo se ejecuta cuando nada más coincide.

> **Atajo:** `spring.mvc.problemdetails.enabled=true` hace que los errores propios de Spring (405, 415, JSON mal formado, validación…) también devuelvan `problem+json`. Extender `ResponseEntityExceptionHandler` te da lo mismo y te permite personalizarlos.

## La anatomía de un ProblemDetail

| Campo | Significado | Ejemplo |
| --- | --- | --- |
| `type` | URI que identifica el **tipo** de error (idealmente una página de documentación) | `https://api.shop.com/errors/out-of-stock` |
| `title` | Resumen corto y humano del tipo de error | `Not enough stock` |
| `status` | El estado HTTP, repetido en el cuerpo | `409` |
| `detail` | Explicación de **esta** ocurrencia | `SKU-1: requested 500, available 12` |
| `instance` | Dónde ocurrió | `/api/orders` |
| *propios* | Cualquier cosa útil para los clientes | `errorCode`, `errors`, `traceId`, `available` |

## Chuleta excepción → estado

| Situación | Excepción (ejemplo) | Estado |
| --- | --- | --- |
| JSON mal formado | `HttpMessageNotReadableException` | 400 |
| Campos inválidos | `MethodArgumentNotValidException` | 400 |
| No autenticado / sin permiso | `AuthenticationException` / `AccessDeniedException` | 401 / 403 |
| El recurso no existe | `OrderNotFoundException` | 404 |
| Método / content type incorrecto | `HttpRequestMethodNotSupportedException` / `HttpMediaTypeNotSupportedException` | 405 / 415 |
| Duplicado, estado incorrecto, conflicto de versión | `DuplicateEmailException`, `OptimisticLockingFailureException` | 409 |
| Regla de negocio rota | `CreditLimitExceededException` | 422 (o 409) |
| Una dependencia está caída | `PaymentProviderUnavailableException` | 503 (o 502) |
| Un bug | cualquier otra | 500 |

## Alternativas que verás

```java
@ResponseStatus(HttpStatus.NOT_FOUND)                       // simple, pero acopla el dominio a HTTP
public class OrderNotFoundException extends RuntimeException { … }

throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found");   // rápido, pero HTTP dentro de los servicios

public class OrderNotFoundException extends ErrorResponseException { … }      // lleva su propio ProblemDetail
```

Funcionan, pero un **advice global + excepciones de dominio** mantiene el código de negocio libre de asuntos de HTTP.

## Registrar bien los errores

- **4xx:** errores del cliente. Regístralos en `INFO`/`WARN`, normalmente **sin** traza (son esperados).
- **5xx:** tus bugs o dependencias que fallan. Regístralos en `ERROR` **con** traza y `traceId`; estos disparan alertas.
- Agrega un **`traceId`** a cada línea de log (Micrometer Tracing lo pone en el MDC) y devuélvelo en las respuestas 5xx para que soporte encuentre el error en segundos.

## Errores comunes

1. `200 OK` con `"success": false`.
2. `try/catch` en cada controlador.
3. Devolver mensajes de excepción o trazas a los clientes.
4. `500` para cosas que son culpa del cliente (recurso faltante, datos inválidos).
5. Atrapar una excepción en un método `@Transactional` y retornar normalmente → **no hay rollback**.
6. Varios formatos de error en la misma API.

## Puntos clave

- Los servicios lanzan **excepciones de dominio**; los controladores no las atrapan.
- Un **`@RestControllerAdvice`** mapea excepciones → **estado + `ProblemDetail`**.
- `ProblemDetail` = `type`, `title`, `status`, `detail`, `instance` + tus propias propiedades.
- Un **comodín** devuelve un `500` seguro con un `traceId`; los detalles van a los **logs**.
- **Un solo formato de error** para toda la API.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
