# Anotaciones de Spring Web

> **En una frase:** con un puñado de anotaciones, Spring conecta cada petición HTTP con un método Java, **vincula** la ruta, el query string, los encabezados y el cuerpo a parámetros tipados, y **escribe** tu valor de retorno como JSON con el estado correcto.

## El mapa: ¿qué anotación lee qué?

![Una petición HTTP a la izquierda; flechas conectan el id de la ruta, el parámetro de query, un encabezado y el cuerpo JSON con @PathVariable, @RequestParam, @RequestHeader y @RequestBody](annotation-map.es.svg)

## Un controlador completo

```java
@RestController                                   // = @Controller + @ResponseBody en cada método
@RequestMapping("/api/orders")                    // prefijo común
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
    @ResponseStatus(HttpStatus.NO_CONTENT)                           // 204, sin cuerpo
    public void delete(@PathVariable long id) {
        orders.delete(id);
    }
}

// DTOs como records: inmutables, concisos, perfectos para JSON
public record CreateOrderRequest(long customerId, List<ItemRequest> items) { }
public record OrderDto(long id, OrderStatus status, BigDecimal total) { }
```

## Míralo en acción

Cada pestaña muestra una anotación recibiendo su parte de la petición:

```widget
{ "type": "http", "src": "controller-http.json" }
```

## Qué pasa dentro de Spring MVC

```widget
{ "type": "flow", "src": "dispatcher-flow.json" }
```

> **Alerta de patrones de diseño:** el `DispatcherServlet` es un **Front Controller**, los handler adapters son **Adapters**, y los message converters son **Strategies** elegidas según `Content-Type` / `Accept`.

## La chuleta de anotaciones

| Anotación | Dónde | Qué hace |
| --- | --- | --- |
| `@RestController` | clase | Controlador cuyos valores de retorno se vuelven el cuerpo de la respuesta |
| `@RequestMapping("/api/orders")` | clase / método | Prefijo de ruta (y opcionalmente método, consumes, produces) |
| `@GetMapping`, `@PostMapping`, `@PutMapping`, `@PatchMapping`, `@DeleteMapping` | método | Conectan un método HTTP + ruta |
| `@PathVariable` | parámetro | Un segmento de la ruta: `/orders/{id}` |
| `@RequestParam` | parámetro | Un parámetro del query string: `?status=PAID` (`required`, `defaultValue`) |
| `@RequestBody` | parámetro | El cuerpo, convertido desde JSON (Jackson) |
| `@RequestHeader` | parámetro | Un encabezado: `@RequestHeader("X-Tenant-Id")` |
| `@CookieValue` | parámetro | Una cookie |
| `@ModelAttribute` | parámetro | Vincula varios parámetros de query a un objeto (`SearchFilter filter`) |
| `@ResponseStatus` | método / clase de excepción | Código de estado fijo |
| `ResponseEntity<T>` | tipo de retorno | Control total: estado + encabezados + cuerpo |
| `@CrossOrigin` | clase / método | Permitir CORS desde otros orígenes (mejor: configuración global) |

### Extras útiles

```java
@GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)    // solo responde JSON
@PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)                     // solo acepta JSON (si no, 415)

@GetMapping("/search")
public List<OrderSummary> search(@ModelAttribute OrderFilter filter) { … }   // ?status=PAID&from=…&to=…

@GetMapping("/{id}")
public ResponseEntity<OrderDto> get(@PathVariable long id) {
    return orders.findOptional(id)
            .map(ResponseEntity::ok)                                         // 200
            .orElse(ResponseEntity.notFound().build());                      // 404
}
```

## Errores que te vas a encontrar (y por qué)

| Estado | Causa típica |
| --- | --- |
| `404 Not Found` | Ningún mapping coincide con la ruta (o tu código lo dice) |
| `405 Method Not Allowed` | La ruta existe, pero no para ese método (POST en un endpoint solo GET) |
| `415 Unsupported Media Type` | `Content-Type` faltante o incorrecto para `@RequestBody` |
| `406 Not Acceptable` | No se puede producir el `Accept` del cliente |
| `400 Bad Request` | JSON mal formado, `@RequestParam` obligatorio faltante, `"abc"` para una path variable `long` |

## Buenas prácticas

- **Controladores delgados:** entra HTTP, sale HTTP. La lógica de negocio va en los servicios.
- **DTOs, no entidades:** nunca expongas entidades JPA (campos internos, carga perezosa, cambios incompatibles accidentales).
- **Records** para los DTOs de petición/respuesta.
- **Inyección por constructor**, sin campos `@Autowired`.
- **Códigos de estado consistentes:** `201` + `Location` para creaciones, `204` para eliminaciones.
- Configura **CORS de forma global** (`WebMvcConfigurer`) en lugar de `@CrossOrigin` en todas partes.

## Errores comunes

1. `@Controller` en lugar de `@RestController` → Spring busca una vista con el nombre de tu valor de retorno.
2. Olvidar `@RequestBody` → los campos llegan vacíos/null.
3. Leer un cuerpo JSON con `@RequestParam`.
4. Devolver entidades con relaciones bidireccionales → recursión infinita en el JSON.
5. Poner `try/catch` en cada método en lugar de un `@RestControllerAdvice` global (siguiente bloque).

## Puntos clave

- `@RestController` + `@XxxMapping` conectan **método HTTP + ruta** con un método Java.
- `@PathVariable` (ruta), `@RequestParam` (query), `@RequestHeader` (encabezados), `@RequestBody` (cuerpo JSON).
- `ResponseEntity` para control total; `@ResponseStatus` para códigos fijos.
- Todo pasa por el **DispatcherServlet**; Jackson convierte JSON en ambos sentidos.
- Los controladores se mantienen **delgados** y hablan en **DTOs**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
