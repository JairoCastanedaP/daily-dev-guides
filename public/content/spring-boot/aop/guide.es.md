# Programación orientada a aspectos

> **En una frase:** **AOP** saca los **temas transversales** (logs, métricas, seguridad, transacciones) de tu código de negocio y los lleva a **aspectos**: un **pointcut** dice *dónde* aplicarlos, un **advice** dice *qué* hacer, y Spring los entrelaza con **proxies**.

## El problema

![Sin AOP, cada uno de tres servicios contiene su propio código de log, auth, tx y métricas sobre una pequeña parte de negocio; con AOP los servicios solo contienen código de negocio y cuatro bandas de aspectos los atraviesan](cross-cutting.es.svg)

Hay código que se necesita **en todas partes** pero no es el **propósito** de ninguna clase. Cópialo en cada método y:
- la lógica de negocio queda enterrada,
- un cambio (nuevo formato de log, nueva métrica) implica editar 200 métodos,
- alguien lo olvidará en el método 201.

## El vocabulario

| Término | Significado | Ejemplo |
| --- | --- | --- |
| **Aspecto** | Una clase con un tema transversal | `TimingAspect` |
| **Join point** | Un punto de la ejecución donde puede correr un aspecto (en Spring: una llamada a un método) | `orderService.placeOrder(cmd)` |
| **Pointcut** | Una expresión que selecciona join points: **dónde** | `@annotation(Timed)` |
| **Advice** | El código que corre ahí: **qué** y **cuándo** | Un `@Around` que mide la llamada |
| **Weaving** | Combinar los aspectos con tu código | Spring: proxies en tiempo de ejecución |

## La estructura

Presiona **Play** para construir un aspecto `@Timed` paso a paso:

```widget
{ "type": "uml", "src": "aop-uml.json" }
```

## Tipos de advice

![Una línea de tiempo alrededor de placeOrder(): @Before corre primero, @AfterReturning si hubo éxito, @AfterThrowing si hubo excepción, @After siempre, y @Around envuelve toda la llamada](advice-types.es.svg)

```java
@Aspect
@Component
class AuditAspect {

    @Before("@annotation(audited)")
    void before(JoinPoint jp, Audited audited) {
        log.info("{} called {}", currentUser(), jp.getSignature().toShortString());
    }

    @AfterReturning(pointcut = "@annotation(Audited)", returning = "result")
    void ok(Object result) { … }

    @AfterThrowing(pointcut = "@annotation(Audited)", throwing = "ex")
    void failed(Exception ex) { … }
}
```

| Advice | Corre | ¿Puede cambiar el resultado? |
| --- | --- | --- |
| `@Before` | Antes del método | No (pero puede lanzar una excepción para bloquearlo) |
| `@AfterReturning` | Después de un retorno normal | No (puede leerlo) |
| `@AfterThrowing` | Después de una excepción | No (puede leerla) |
| `@After` | Siempre, como `finally` | No |
| `@Around` | Envuelve la llamada: tú llamas a `proceed()` | **Sí**: el más poderoso, úsalo con cuidado |

## Míralo en acción

```widget
{ "type": "flow", "src": "aop-flow.json" }
```

## Expresiones de pointcut

```java
@Around("@annotation(com.shop.Timed)")                     // métodos con una anotación ✅ explícito
@Around("within(@org.springframework.stereotype.Service *)") // todos los métodos de cada @Service
@Around("execution(* com.shop.orders..*Service.*(..))")    // por paquete / patrón de nombre
@Around("bean(*Controller)")                                // por nombre de bean

@Pointcut("execution(public * com.shop..*Service.*(..))")  // pointcut con nombre, reutilizable
void services() { }
@Around("services() && !@annotation(NoMetrics)")
```

> Prefiere **anotaciones propias**: quien lee el método ve `@Timed` y sabe que algo pasa.

## Ya usas AOP todos los días

| Anotación | Aspecto detrás |
| --- | --- |
| `@Transactional` | Begin / commit / rollback |
| `@Cacheable` | Devuelve el valor en caché o llama y lo guarda |
| `@Async` | Corre el método en otro hilo |
| `@PreAuthorize` | Verifica permisos antes de la llamada |
| `@Retryable`, `@CircuitBreaker` | Reintenta / falla rápido |
| `@Timed`, `@Observed` (Micrometer) | Métricas y trazas |

Así que todas comparten las **reglas de los proxies**: solo beans de Spring, métodos **públicos**, **sin autoinvocación**. Si necesitas aspectos en objetos que no son de Spring o en métodos privados, el weaving de **AspectJ** (en compilación o al cargar las clases) quita esos límites.

## Orden

```java
@Aspect @Component @Order(1)  class SecurityAspect { … }   // el más externo: corre primero
@Aspect @Component @Order(10) class TimingAspect { … }
```

## Errores comunes

1. Un `@Around` que **olvida `proceed()`**: el método nunca corre, en silencio.
2. **Pointcuts demasiado amplios** (`execution(* *(..))`): arranque lento y comportamiento sorpresivo.
3. **Reglas de negocio en aspectos**: lógica invisible que nadie encuentra.
4. Esperar aspectos en **autoinvocación**, métodos privados u objetos creados con `new`.
5. Tragarse excepciones en un advice.

## Puntos clave

- AOP aísla los **temas transversales**: se escriben una vez y se aplican por **pointcut**.
- **Aspecto** = **pointcut** (dónde) + **advice** (qué/cuándo).
- `@Around` es el más poderoso: llama siempre a **`proceed()`**.
- `@Transactional`, `@Cacheable`, `@Async`, `@PreAuthorize`… son todos **aspectos sobre proxies**.
- Usa aspectos para temas **técnicos**; mantén visibles las **reglas de negocio**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
