# Principios SOLID

> **En una frase:** cinco principios de diseño que mantienen el código orientado a objetos fácil de cambiar, probar y entender.

El acrónimo lo popularizó Robert C. Martin ("Uncle Bob"). Ninguno de los principios es nuevo ni mágico: todos luchan contra el mismo enemigo, **el código difícil de cambiar**. Cada patrón de diseño de esta sección aplica uno o varios de ellos, así que este es el mejor punto de partida.

![Los cinco principios SOLID: responsabilidad única, abierto/cerrado, sustitución de Liskov, segregación de interfaces e inversión de dependencias](solid.es.svg)

| Letra | Principio | En palabras simples | Olor que corrige |
| --- | --- | --- | --- |
| **S** | Responsabilidad única | Una clase, un motivo de cambio | "Clases dios" de más de 1.000 líneas |
| **O** | Abierto/cerrado | Agrega comportamiento con código nuevo | `if/else` o `switch` que crece con cada caso |
| **L** | Sustitución de Liskov | Un subtipo debe cumplir las promesas de su padre | Subclases que lanzan `UnsupportedOperationException` |
| **I** | Segregación de interfaces | Interfaces pequeñas, una por cliente | Interfaces de 20 métodos que nadie usa completas |
| **D** | Inversión de dependencias | Depende de abstracciones, no de detalles | `new StripeClient()` dentro del código de negocio |

## S — Principio de responsabilidad única

> Una clase debería tener **un solo motivo para cambiar**.

Un "motivo de cambio" suele ser **una persona o un equipo** que puede pedirte cambios: el negocio, el DBA, marketing, finanzas. Si dos de ellos pueden obligarte a editar la misma clase, esa clase tiene dos responsabilidades.

**Antes:** un servicio lo hace todo.

```java
@Service
public class OrderService {

    public Order placeOrder(OrderRequest request) {
        if (request.amount().compareTo(MAX) > 0) {                 // reglas de negocio
            throw new BusinessException("Amount too high");
        }
        Order order = jdbcTemplate.update("INSERT INTO orders ...");  // persistencia
        mailSender.send(buildHtmlEmail(order));                      // notificaciones
        pdfWriter.write(buildInvoice(order));                        // facturas
        return order;
    }
    // + 900 líneas más…
}
```

Presiona **Reproducir** y mira cómo la clase se divide por motivo de cambio:

```widget
{ "type": "uml", "src": "srp-uml.json" }
```

> **Truco:** describe la clase en una frase. Si necesitas la palabra **"y"** ("valida *y* guarda *y* envía correos"), probablemente tiene varias responsabilidades.

## O — Principio abierto/cerrado

> El software debería estar **abierto a la extensión** pero **cerrado a la modificación**.

Deberías poder agregar un caso nuevo **escribiendo código nuevo**, no editando código que ya funciona (y que ya está probado y en producción).

**Antes:** cada descuento nuevo obliga a editar el mismo método.

```java
public Money total(Cart cart) {
    Money subtotal = cart.subtotal();
    if (cart.customerType() == REGULAR) {
        return subtotal;
    } else if (cart.customerType() == VIP) {
        return subtotal.multiply(0.90);
    } else if (cart.customerType() == EMPLOYEE) {   // agregado el mes pasado
        return subtotal.multiply(0.80);
    }                                               // ¿Black Friday? A editar otra vez…
    return subtotal;
}
```

**Después:** la parte que varía queda detrás de una interfaz. Un descuento nuevo es una **clase nueva**:

```widget
{ "type": "uml", "src": "ocp-dip-uml.json" }
```

> Este diagrama muestra **dos** principios a la vez: la interfaz hace que el checkout sea **abierto/cerrado** (O), y la flecha que apunta a la abstracción es la **inversión de dependencias** (D). También es el patrón **Strategy**, que estudiarás más adelante.

## L — Principio de sustitución de Liskov

> Los objetos de un subtipo deben poder usarse **en cualquier lugar** donde se espera el tipo padre, **sin sorpresas**.

La herencia es una promesa: "una `GiftCard` **es un** `PaymentMethod`". Si el hijo rompe esa promesa, todo el código que confía en el padre puede fallar.

```java
public abstract class PaymentMethod {
    public abstract void charge(Money amount);
    public abstract void refund(Money amount);
}

public class GiftCard extends PaymentMethod {
    public void charge(Money amount) { /* ok */ }

    public void refund(Money amount) {
        throw new UnsupportedOperationException("Gift cards can't be refunded"); // ❌ promesa rota
    }
}

// En otro lugar, escrito para PaymentMethod:
order.paymentMethod().refund(order.total());   // 💥 explota solo con tarjetas de regalo
```

**Solución:** modela las capacidades reales. Solo lo que se puede reembolsar lo promete:

```java
public interface PaymentMethod { void charge(Money amount); }
public interface Refundable   { void refund(Money amount); }

public class CreditCard implements PaymentMethod, Refundable { … }
public class GiftCard   implements PaymentMethod { … }   // sin promesas falsas
```

Reglas prácticas para un subtipo bien portado:

- No **lances excepciones nuevas** que el padre no declara.
- No **pidas más** (precondiciones más estrictas, p. ej. "el monto debe ser > 100").
- No **entregues menos** (postcondiciones más débiles, p. ej. devolver `null` donde el padre nunca lo hace).

> **Ejemplo real en el JDK:** `List.of(1, 2, 3).add(4)` lanza `UnsupportedOperationException`. Una lista inmutable "es una" `List`, pero no puede cumplir la promesa de `add()`. Útil, pero es un compromiso conocido de LSP.

## I — Principio de segregación de interfaces

> Los clientes no deberían verse obligados a depender de **métodos que no usan**.

Una interfaz "gorda" acopla a todos con todo: si el reporte solo lee pedidos, ¿por qué puede llamar a `cancel()`? ¿Y por qué su prueba necesita un fake con 15 métodos?

```java
public interface OrderOperations {          // ❌ una interfaz para todos los clientes
    Order findById(Long id);
    List<Order> findAll();
    Order save(Order order);
    void cancel(Long id);
    void refund(Long id);
    byte[] exportCsv();
}
```

Divídela por cliente:

```widget
{ "type": "uml", "src": "isp-uml.json" }
```

## D — Principio de inversión de dependencias

> Los módulos de alto nivel no deberían depender de los módulos de bajo nivel. **Ambos deberían depender de abstracciones.**

El **código de negocio** (alto nivel) define la interfaz que necesita (`PaymentGateway`). Los **detalles técnicos** (bajo nivel: Stripe, PayPal, un fake) la implementan. La flecha de dependencia se **invierte**: ahora los detalles apuntan al negocio, y no al revés.

```java
public interface PaymentGateway {            // pertenece al código de negocio
    PaymentResult charge(Order order);
}

@Component
class StripeGateway implements PaymentGateway { … }   // un detalle

@Service
class CheckoutService {
    private final PaymentGateway gateway;    // ✅ abstracción, no Stripe

    CheckoutService(PaymentGateway gateway) { // inyección por constructor
        this.gateway = gateway;
    }
}
```

¿Entonces quién crea `StripeGateway`? **Spring.** Eso es la *inversión de control*:

```widget
{ "type": "flow", "src": "dip-flow.json" }
```

> **DIP vs. DI:** la *inversión de dependencias* es el principio de diseño (depender de abstracciones). La *inyección de dependencias* es una técnica para aplicarlo (otro te pasa la dependencia). El contenedor de Spring hace la inyección por ti.

## SOLID en una aplicación Spring Boot

| Principio | Dónde lo ves en Spring |
| --- | --- |
| S | `@RestController`, `@Service` y `@Repository`, cada uno con una tarea |
| O | Agrega un nuevo `@Component` que implementa una interfaz; inyecta `List<DiscountPolicy>` para obtenerlos todos |
| L | Repositorios de Spring Data: cualquier implementación de `JpaRepository` sirve donde se espera `CrudRepository` |
| I | `CrudRepository`, `PagingAndSortingRepository`, `JpaRepository`: interfaces pequeñas que combinas |
| D | Inyección de interfaces por constructor en todas partes |

## Ventajas

- **Cambiar es más barato:** un cambio toca una clase pequeña en lugar de una gigante.
- **Se puede probar:** las dependencias de interfaces se reemplazan por fakes en las pruebas unitarias.
- **Se lee mejor:** clases pequeñas con nombres claros explican qué hace el sistema.
- **Trabajo en paralelo:** dos desarrolladores rara vez editan el mismo archivo.

## Cuándo NO forzarlo

- **Sobreingeniería:** una interfaz con una sola implementación "por si acaso" agrega archivos, no valor. Agrega la abstracción cuando el segundo caso (o una prueba) de verdad la necesite.
- **Scripts pequeños y prototipos:** importa más la velocidad que la flexibilidad.
- **Dividir demasiado:** 40 clases de un método son tan difíciles de seguir como una clase gigante. Busca **alta cohesión**, no la clase más pequeña posible.

## Errores comunes

1. Confundir SRP con "un método por clase".
2. Crear pares `IOrderService` / `OrderServiceImpl` para todo, sin una segunda implementación real.
3. Usar herencia para reutilizar código cuando el hijo no puede cumplir las promesas del padre (rompe LSP). Prefiere la **composición**.
4. Inyección por campo con `@Autowired` en campos privados: oculta dependencias y complica las pruebas. Usa el constructor.
5. Dejar que la interfaz de negocio filtre tipos técnicos (`StripeChargeResponse` en `PaymentGateway`).

## Puntos clave

- **S:** un motivo de cambio por clase.
- **O:** comportamiento nuevo = clase nueva detrás de una interfaz.
- **L:** un subtipo debe poder reemplazar a su padre sin más.
- **I:** interfaces pequeñas por cliente.
- **D:** el negocio depende de abstracciones; Spring inyecta los detalles.
- Usa SOLID como **brújula**, no como ley: primero la simplicidad.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
