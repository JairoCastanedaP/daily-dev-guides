# Chain of Responsibility

> **En una frase:** pasa una petición por una **cadena de manejadores**; cada uno la **atiende (o la rechaza)** o **la pasa al siguiente**, y el emisor no sabe cuál va a actuar.

**Categoría:** comportamiento

## El problema

Antes de cobrar un pedido, el checkout lo valida:

```java
public Result place(Order order) {
    if (!stock.isAvailable(order)) return Result.rejected("No stock");
    if (order.address().isIncomplete()) return Result.rejected("Bad address");
    if (fraudApi.score(order) > 80) return Result.rejected("Suspicious");       // llamada a API pagada
    if (order.isB2B() && credit.exceeds(order)) return Result.rejected("Credit limit");
    if (order.hasPromo() && !promos.isValid(order)) return Result.rejected("Promo expired");
    // … 300 líneas después
    return payments.charge(order);
}
```

Cada regla nueva edita este método. Reordenar reglas (para no llamar a la API de fraude pagada con pedidos sin stock) obliga a tocar código de negocio. Probar una regla obliga a preparar todas las demás.

## La solución

Cada regla se vuelve un **manejador**: un objeto pequeño que mira la petición y decide: **rechazar** (detener la cadena) o **pasarla** al siguiente manejador. El cliente envía la petición solo al **primer** manejador. La cadena se puede reordenar, extender o acortar sin tocar al cliente.

![Una carretera con tres puntos de control: el pedido 1 los pasa todos y llega al pago; el pedido 2 es detenido en el control de fraude](chain.es.svg)

## La estructura

Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "chain-uml.json" }
```

## Míralo en acción

```widget
{ "type": "flow", "src": "chain-flow.json" }
```

## Ejemplo 1: manejadores enlazados clásicos

```java
public interface OrderCheck {
    Result check(Order order);
}

public abstract class BaseCheck implements OrderCheck {
    private OrderCheck next;

    public OrderCheck linkWith(OrderCheck next) {     // devuelve next, así las llamadas se encadenan
        this.next = next;
        return next;
    }

    protected Result passToNext(Order order) {
        return next == null ? Result.ok() : next.check(order);
    }
}

public class FraudCheck extends BaseCheck {
    public Result check(Order order) {
        if (fraudApi.score(order) > 80) {
            return Result.rejected("Suspicious order");    // cortocircuito
        }
        return passToNext(order);
    }
}

// Armar la cadena
BaseCheck chain = new StockCheck();
chain.linkWith(new FraudCheck())
     .linkWith(new CreditLimitCheck());

Result result = chain.check(order);
```

## Ejemplo 2: a la manera de Spring (una cadena basada en lista)

```java
public interface OrderCheck {
    Optional<String> rejectionReason(Order order);    // vacío = OK
}

@Component @Order(1) class StockCheck       implements OrderCheck { … }   // barata → primero
@Component @Order(2) class AddressCheck     implements OrderCheck { … }
@Component @Order(3) class FraudCheck       implements OrderCheck { … }   // API pagada → después
@Component @Order(4) class CreditLimitCheck implements OrderCheck { … }

@Service
public class OrderValidator {
    private final List<OrderCheck> checks;            // inyectadas en el orden de @Order

    public Result validate(Order order) {
        for (OrderCheck check : checks) {
            Optional<String> reason = check.rejectionReason(order);
            if (reason.isPresent()) return Result.rejected(reason.get());   // detener la cadena
        }
        return Result.ok();
    }
}
```

Regla nueva = **un `@Component` nuevo**. Reordenar = cambiar un número.

## La cadena que usas todos los días: filtros de servlet y Spring Security

```java
public class ApiKeyFilter extends OncePerRequestFilter {
    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if (!keys.isValid(req.getHeader("X-API-Key"))) {
            res.sendError(401);          // no llamar a la cadena → la petición SE DETIENE aquí
            return;
        }
        chain.doFilter(req, res);        // pasarla al siguiente filtro (y al final, al controlador)
    }
}
```

**Spring Security** es literalmente un `SecurityFilterChain`: CORS → CSRF → autenticación → autorización → … → tu controlador.

| Dónde | Cadena |
| --- | --- |
| API de Servlet | `Filter` + `FilterChain.doFilter()` |
| Spring Security | `SecurityFilterChain` (≈15 filtros) |
| Spring MVC | `HandlerInterceptor.preHandle()` que devuelve `false` detiene la petición |
| Spring WebFlux / Gateway | Cadenas de `WebFilter`, `GatewayFilter` del gateway |
| `java.util.logging` | Un logger pasa los registros a los handlers de su padre |
| El propio Java | Una excepción sube por la pila de llamadas hasta que un `catch` la atiende |

## Chain of Responsibility vs. patrones parecidos

| | Chain of Responsibility | Decorator | Observer |
| --- | --- | --- | --- |
| Puede detener el flujo | ✅ cualquier manejador | ❌ siempre delega | ❌ |
| Quién procesa | Uno (o varios, hasta que uno detiene) | Cada capa | **Todos** los observadores |
| Uso típico | Validación, filtros, aprobaciones | Agregar comportamiento | Reaccionar a eventos |

## Ventajas

- **Responsabilidad única:** cada manejador verifica una cosa.
- **Abierto/cerrado:** agrega, quita o reordena manejadores sin tocar al cliente.
- **Cortocircuito:** se detiene en el primer rechazo, ahorrando trabajo (y dinero).
- **Se puede probar:** cada manejador se prueba aislado.

## Desventajas

- **No hay garantía de atención:** la petición puede llegar al final sin que nadie la atienda; define el comportamiento por defecto.
- **Bugs de orden:** un orden equivocado puede saltarse verificaciones importantes o desperdiciar llamadas costosas.
- **Depuración:** el flujo está repartido en muchas clases.
- **Rendimiento:** cadenas muy largas agregan costo en cada petición.

## Cuándo usarlo

- ✅ Una petición debe pasar por **varias verificaciones o pasos independientes**, y cualquiera puede detenerla.
- ✅ El conjunto o el orden de los manejadores **cambia** o se configura.
- ✅ **Filtros HTTP**, pipelines de validación, flujos de aprobación (gerente → director → CFO), escalamiento de soporte.
- ❌ Todos los pasos deben ejecutarse siempre y ninguno puede detener el flujo: usa una lista simple o Decorator.

## Errores comunes

1. Olvidar llamar al siguiente manejador (o a `chain.doFilter()`), así las peticiones válidas se detienen en silencio.
2. Poner manejadores costosos antes que los baratos.
3. Manejadores que dependen de efectos secundarios de manejadores anteriores sin hacerlo explícito.
4. No definir qué pasa cuando se llega al final de la cadena.
5. Armar la cadena en muchos lugares.

## Patrones relacionados

- **Decorator:** misma estructura de enlace, pero siempre delega.
- **Command:** las peticiones que viajan por una cadena suelen ser objetos comando.
- **Composite:** una petición puede subir por la cadena de padres de un compuesto.

## Puntos clave

- Cadena = **manejadores enlazados uno tras otro**; cada uno **atiende/rechaza** o **pasa adelante**.
- El cliente conoce **solo el primer eslabón**.
- En Spring: `List<Handler>` + `@Order`, filtros de servlet, `SecurityFilterChain`.
- Pon **primero las verificaciones baratas** y define qué pasa al **final de la cadena**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
