# Proxy

> **En una frase:** pon un **objeto sustituto** con la misma interfaz delante del real, para **controlar el acceso** a él: verificar permisos, abrir transacciones, cargarlo de forma perezosa o llamarlo por la red.

**Categoría:** estructural · **También conocido como:** Surrogate (sustituto)

## Por qué este importa tanto en Spring

Usas proxies todos los días, probablemente sin notarlo: `@Transactional`, `@Cacheable`, `@Async`, `@PreAuthorize`, `@Retryable`, la carga perezosa de Hibernate, los clientes Feign… **todos son proxies**. Entender el patrón explica por qué funcionan, y por qué a veces **no**.

## El problema

Emitir una factura guarda la factura **y** sus líneas. O se guarda todo, o nada:

```java
public Invoice issue(Order order) {
    Connection c = dataSource.getConnection();
    c.setAutoCommit(false);
    try {
        Invoice invoice = invoices.save(…);
        lines.saveAll(…);
        c.commit();
        return invoice;
    } catch (RuntimeException e) {
        c.rollback();
        throw e;
    } finally {
        c.close();
    }
}
```

Ahora repite eso en 200 métodos de servicio, y agrega verificaciones de seguridad, métricas y caché. La lógica de negocio desaparece bajo el código técnico.

## La solución

Mantén tu clase **pura**. Otro objeto con la **misma interfaz** se para delante de ella y hace el trabajo técnico **antes y después** de delegar la llamada. El cliente recibe el proxy y no nota la diferencia.

![Un guardia (el proxy) revisa cada llamada que entra desde afuera antes de que llegue al servicio real; una llamada this.method() dentro de la clase se salta al guardia](proxy.es.svg)

## La estructura

Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "proxy-uml.json" }
```

## Míralo en acción

Lo que realmente pasa cuando tu controlador llama a un método `@Transactional`:

```widget
{ "type": "flow", "src": "proxy-flow.json" }
```

## Ejemplo 1: un proxy escrito a mano

```java
public class TransactionalInvoiceService implements InvoiceService {

    private final InvoiceService target;        // el objeto real
    private final TransactionManager tx;

    public Invoice issue(Order order) {
        tx.begin();
        try {
            Invoice invoice = target.issue(order);
            tx.commit();
            return invoice;
        } catch (RuntimeException e) {
            tx.rollback();
            throw e;
        }
    }
}
```

## Ejemplo 2: un proxy dinámico (así lo hacen los frameworks)

Los frameworks no escriben una clase proxy por servicio: las **generan** en tiempo de ejecución.

```java
InvoiceService real = new RealInvoiceService();

InvoiceService timed = (InvoiceService) Proxy.newProxyInstance(
        InvoiceService.class.getClassLoader(),
        new Class<?>[] { InvoiceService.class },
        (proxy, method, args) -> {
            long start = System.nanoTime();
            try {
                return method.invoke(real, args);           // delega al objeto real
            } finally {
                log.info("{} took {} µs", method.getName(), (System.nanoTime() - start) / 1000);
            }
        });
```

Spring Boot usa **CGLIB** por defecto: genera una **subclase** de tu bean al arrancar (`RealInvoiceService$$SpringCGLIB$$0`) y sobrescribe los métodos públicos.

## Ejemplo 3: Spring lo hace por ti

```java
@Service
public class RealInvoiceService implements InvoiceService {

    @Transactional
    public Invoice issue(Order order) {          // solo lógica de negocio
        Invoice invoice = invoices.save(Invoice.from(order));
        lines.saveAll(invoice.lines());
        return invoice;
    }
}
```

## La trampa: la autoinvocación

```java
@Service
public class RealInvoiceService {

    public void issueAndNotify(Order order) {
        Invoice invoice = this.issue(order);   // ❌ 'this' es el objeto real, no el proxy
        this.sendEmail(invoice);               // ❌ @Async ignorado: se ejecuta de forma síncrona
    }

    @Transactional public Invoice issue(Order order) { … }
    @Async         public void sendEmail(Invoice invoice) { … }
}
```

El proxy solo ve las llamadas que **entran desde afuera**. Una llamada con `this` va directo al objeto real, así que **no se abre ninguna transacción** y **no se usa ningún hilo asíncrono**. Lo mismo pasa con los métodos **`private`** y **`final`**: una subclase generada no puede sobrescribirlos.

**Soluciones:** mueve el método a otro bean e inyéctalo; o reestructura para que el método anotado sea el punto de entrada.

## Tipos de proxy

| Tipo | Qué controla | En Java/Spring |
| --- | --- | --- |
| **Virtual** | Crea/carga el objeto real solo cuando se necesita | Asociaciones perezosas de Hibernate, beans `@Lazy` |
| **De protección** | Quién puede llamarlo | `@PreAuthorize`, `@Secured` |
| **Remoto** | El objeto real vive en otra máquina | Clientes Feign, stubs gRPC, RMI |
| **De caché** | Devuelve un resultado guardado | `@Cacheable` |
| **Inteligente / AOP** | Trabajo extra alrededor de la llamada | `@Transactional`, `@Async`, `@Retryable`, `@Timed` |

> **`LazyInitializationException`** es un proxy virtual que falla: intentó cargar sus datos después de que se cerró la sesión (transacción) de Hibernate.

## Proxy vs. Decorator

Misma estructura (misma interfaz + un objeto envuelto), distinta **intención**:

| | Proxy | Decorator |
| --- | --- | --- |
| Intención | **Controlar el acceso** / gestionar la vida del objeto real | **Agregar características** |
| Quién lo crea | Normalmente un framework, de forma invisible | Normalmente tu código, apilado explícitamente |
| Conoce el objeto real | A menudo lo crea o lo localiza (perezoso, remoto) | Lo recibe en el constructor |
| Capas | Normalmente una | Muchas, en cualquier orden |

## Ventajas

- **Separación de responsabilidades:** la lógica de negocio queda limpia; lo técnico vive en el proxy.
- **Transparente:** el cliente usa la misma interfaz.
- **Carga perezosa y acceso remoto** sin cambiar el cliente.
- **Control centralizado:** seguridad, transacciones y caché en un solo lugar para todos los métodos.

## Desventajas

- **Magia:** comportamiento que no ves en el código; sorprende a quienes llegan nuevos.
- **Trampas de autoinvocación y visibilidad** (`this`, `private`, `final`).
- **Indirección:** trazas más largas, un pequeño costo de rendimiento.
- **Identidad:** `bean.getClass()` es la clase del proxy, no la tuya.

## Cuándo usarlo

- ✅ **Control de acceso** transversal: transacciones, seguridad, caché, métricas.
- ✅ **Objetos costosos** que deben crearse o cargarse solo cuando se pidan.
- ✅ **Servicios remotos** que quieres llamar como objetos locales.
- ❌ Cuando el comportamiento extra es específico de un solo lugar (escríbelo ahí).

## Errores comunes

1. Llamar a un método `@Transactional`/`@Async`/`@Cacheable` con `this`.
2. Anotar métodos `private` o `final`.
3. Atrapar la excepción dentro del método, así el proxy nunca la ve y hace **commit** de todas formas.
4. Acceder a asociaciones perezosas fuera de la transacción (`LazyInitializationException`).
5. Verificar `bean instanceof RealInvoiceService` o comparar clases.

## Patrones relacionados

- **Decorator:** misma forma, agrega características en lugar de controlar el acceso.
- **Adapter:** ofrece una interfaz *distinta*; un proxy mantiene la *misma*.
- **Facade:** simplifica muchos objetos; un proxy sustituye a uno.

## Puntos clave

- Proxy = **misma interfaz + controla el acceso** al objeto real.
- `@Transactional`, `@Cacheable`, `@Async`, `@PreAuthorize`, la carga perezosa de Hibernate y Feign son **proxies**.
- Solo las llamadas que **entran por el proxy** tienen su comportamiento: cuidado con `this`, `private` y `final`.
- Los proxies virtuales, de protección, remotos, de caché e inteligentes resuelven problemas distintos con la misma idea.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
