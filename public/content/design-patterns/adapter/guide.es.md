# Adapter

> **En una frase:** convierte la interfaz de una clase existente en la interfaz que espera tu código, para que dos piezas incompatibles puedan trabajar juntas.

**Categoría:** estructural · **También conocido como:** Wrapper (envoltorio)

## El problema

Tu checkout depende de una interfaz limpia que diseñaste:

```java
public interface PaymentGateway {
    PaymentResult charge(Order order);
}
```

Ahora el negocio quiere **PayPal**. Su SDK es muy bueno, pero habla otro idioma:

```java
// Código de terceros: no lo puedes cambiar
public class PayPalClient {
    public PayPalResponse makePayment(String payerEmail, double amountUsd) { … }
}
```

Otro nombre de método, un email en lugar de un pedido, un `double` en lugar de `Money`, un estado `String` en lugar de tu enum, y sus propias excepciones. Podrías cambiar `CheckoutService` para llamar a PayPal directamente… y volver a hacerlo con el siguiente proveedor, y con el siguiente.

## La solución

Escribe una clase pequeña que **implementa tu interfaz** y **envuelve al SDK**. Traduce cada llamada de entrada, y cada resultado (y excepción) de salida. Como un adaptador de enchufe de viaje: ni el tomacorriente ni el enchufe cambian.

![Un enchufe de PayPal con pines redondos no encaja en el tomacorriente PaymentGateway hasta que se pone un adaptador en medio](adapter.es.svg)

## La estructura

Cuatro roles: **Target** (la interfaz que espera el cliente), **Adaptee** (la clase incompatible), **Adapter** (implementa el target, envuelve al adaptee) y **Cliente**. Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "adapter-uml.json" }
```

## Míralo en acción

```widget
{ "type": "flow", "src": "adapter-flow.json" }
```

## Ejemplo: un adapter para PayPal

```java
@Component
@ConditionalOnProperty(name = "payments.provider", havingValue = "paypal")
public class PayPalAdapter implements PaymentGateway {

    private final PayPalClient client;
    private final CurrencyConverter converter;

    public PayPalAdapter(PayPalClient client, CurrencyConverter converter) {
        this.client = client;
        this.converter = converter;
    }

    @Override
    public PaymentResult charge(Order order) {
        try {
            double usd = converter.toUsd(order.total()).doubleValue();     // traducir la ENTRADA
            PayPalResponse response = client.makePayment(order.customerEmail(), usd);
            return toResult(response);                                     // traducir la SALIDA
        } catch (PayPalException e) {
            throw new PaymentException("PayPal payment failed", e);        // traducir errores
        }
    }

    private PaymentResult toResult(PayPalResponse response) {
        return switch (response.status()) {
            case "COMPLETED" -> PaymentResult.APPROVED;
            case "PENDING"   -> PaymentResult.PENDING;
            default          -> PaymentResult.DECLINED;
        };
    }
}
```

`CheckoutService` no cambia en absoluto. Sigue recibiendo un `PaymentGateway`.

> **Regla de oro:** un adapter **solo traduce**. Nada de decisiones de negocio ("si el pedido supera $1.000, pide 3DS…") dentro de él. Esas pertenecen al dominio.

## Adapter de objeto vs. adapter de clase

| | Adapter de objeto ✅ | Adapter de clase |
| --- | --- | --- |
| Cómo | **Envuelve** al adaptee (composición) | **Extiende** al adaptee e implementa el target (herencia) |
| Funciona con clases `final` | ✅ | ❌ |
| Adapta subclases del adaptee | ✅ | ❌ |
| Puede sobrescribir comportamiento del adaptee | ❌ | ✅ |

En Java, el **adapter de objeto** casi siempre es la opción correcta.

## Adapters que ya usas

| Dónde | Qué adapta |
| --- | --- |
| `Arrays.asList(array)` | Un array → una `List` |
| `new InputStreamReader(inputStream, UTF_8)` | Bytes (`InputStream`) → caracteres (`Reader`) |
| `Collections.enumeration(list)` | Una `Collection` → una antigua `Enumeration` |
| `HandlerAdapter` de Spring MVC | Handlers muy distintos → una sola forma de llamarlos desde `DispatcherServlet` |
| `MessageListenerAdapter` de Spring | Cualquier método de un POJO → un `MessageListener` de JMS |
| **Arquitectura hexagonal** | Un **driven adapter** implementa un puerto llamando a JPA, Kafka, una API HTTP… |

> Si estudiaste la **arquitectura hexagonal**, ya viste este patrón: los puertos son interfaces target y cada clase de infraestructura es un adapter.

## Ventajas

- **Reutilizas** código existente o de terceros sin modificarlo.
- **Aislamiento:** los tipos y excepciones del proveedor se quedan en una clase; el dominio queda limpio.
- **Responsabilidad única:** la traducción vive en un solo lugar.
- **Abierto/cerrado:** un proveedor nuevo = un adapter nuevo.
- **Se puede probar:** el cliente se prueba con un target falso; el adapter con un adaptee falso.

## Desventajas

- **Una clase más** (y a veces código de mapeo que se siente repetitivo).
- **Abstracciones con fugas:** si el target se diseña demasiado pegado a un proveedor, el siguiente adapter será incómodo.
- **Costo de rendimiento** si la traducción es pesada (grandes conversiones de objetos en cada llamada).

## Cuándo usarlo

- ✅ Integrar **SDKs de terceros** y **APIs externas**.
- ✅ Envolver **código legado** que no puedes o no quieres tocar.
- ✅ Implementar **puertos** en arquitectura hexagonal/clean.
- ✅ Soportar **varios proveedores** detrás de una interfaz.
- ❌ Cuando eres dueño de ambos lados y simplemente puedes cambiar uno.

## Errores comunes

1. Dejar que los tipos del adaptee se filtren por el target (`PayPalResponse charge(Order)`).
2. Relanzar las excepciones del proveedor en lugar de mapearlas.
3. Poner lógica de negocio en el adapter.
4. Diseñar la interfaz target como una copia de la API del primer proveedor.
5. Construir un adapter para código propio que simplemente podrías refactorizar.

## Patrones relacionados

- **Facade:** define una interfaz *nueva y más simple* para un subsistema; Adapter hace que una interfaz *existente* encaje en una *esperada*.
- **Decorator:** mantiene la *misma* interfaz y agrega comportamiento; Adapter *cambia* la interfaz.
- **Proxy:** mantiene la *misma* interfaz y controla el acceso.

## Puntos clave

- Adapter = **"que encaje"**: interfaz target + adaptee envuelto.
- Traduce **llamadas, tipos, resultados y excepciones**, y nada más.
- Prefiere los **adapters de objeto** (composición).
- La arquitectura hexagonal está construida sobre adapters.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
