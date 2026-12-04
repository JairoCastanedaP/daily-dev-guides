# State

> **En una frase:** permite que un objeto **cambie su comportamiento cuando cambia su estado interno**, delegando cada acción en un objeto que representa su **estado actual**.

**Categoría:** comportamiento · **También conocido como:** Objects for States

## El problema

Un pedido tiene un ciclo de vida: CREATED → PAID → SHIPPED → DELIVERED, y se puede CANCELLED en el camino. La primera versión habitual:

```java
public void ship() {
    switch (status) {
        case CREATED   -> throw new IllegalStateException("Pay the order first");
        case PAID      -> { shipping.create(this); status = SHIPPED; }
        case SHIPPED, DELIVERED -> throw new IllegalStateException("Already shipped");
        case CANCELLED -> throw new IllegalStateException("Order cancelled");
    }
}

public void cancel() {
    switch (status) { … }      // otro switch
}
public void pay()     { switch (status) { … } }
public void deliver() { switch (status) { … } }
public void refund()  { switch (status) { … } }
```

Cada método repite un `switch` sobre el estado. Las reglas de **un** estado están repartidas en **todos** los métodos. Cuando el negocio agrega ON_HOLD, debes actualizar cada switch… y olvidar uno envía pedidos que deberían estar en espera.

## La solución

Convierte cada estado en una **clase** con un método por evento (`pay`, `ship`, `deliver`, `cancel`). El pedido (el **contexto**) guarda una referencia a su objeto de estado actual y le **delega** cada acción. Cada estado sabe qué está permitido y **mueve el pedido al siguiente estado** (la transición). Todo lo demás lanza un error claro.

![Una ficha de pedido va de CREATED a PAID, SHIPPED y DELIVERED; ship() en CREATED parpadea en rojo y se rechaza](state.es.svg)

## La estructura

Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "state-uml.json" }
```

## Míralo en acción

La máquina de estados de un pedido, transición por transición:

```widget
{ "type": "flow", "src": "state-flow.json" }
```

## Ejemplo 1: clases de estado

```java
public interface OrderState {
    default void pay(Order o)     { throw notAllowed("pay"); }
    default void ship(Order o)    { throw notAllowed("ship"); }
    default void deliver(Order o) { throw notAllowed("deliver"); }
    default void cancel(Order o)  { throw notAllowed("cancel"); }
    String name();

    private IllegalStateException notAllowed(String action) {
        return new IllegalStateException("Can't " + action + " an order in state " + name());
    }
}

class CreatedState implements OrderState {
    public void pay(Order o)    { o.charge(); o.changeState(new PaidState()); }
    public void cancel(Order o) { o.changeState(new CancelledState()); }
    public String name()        { return "CREATED"; }
}

class PaidState implements OrderState {
    public void ship(Order o)   { o.createShipment(); o.changeState(new ShippedState()); }
    public void cancel(Order o) { o.refund(); o.changeState(new CancelledState()); }   // mismo evento, comportamiento distinto
    public String name()        { return "PAID"; }
}

class ShippedState implements OrderState {
    public void deliver(Order o) { o.changeState(new DeliveredState()); }
    public String name()         { return "SHIPPED"; }      // cancel() → default → excepción
}

public class Order {
    private OrderState state = new CreatedState();

    public void pay()     { state.pay(this); }
    public void ship()    { state.ship(this); }
    public void deliver() { state.deliver(this); }
    public void cancel()  { state.cancel(this); }

    void changeState(OrderState next) { this.state = next; }
}
```

Los métodos default que lanzan excepción hacen diminuta cada clase de estado: solo escribe **lo que está permitido**.

## Ejemplo 2: una máquina de estados con un enum (compacta y fácil de persistir)

```java
public enum OrderStatus {
    CREATED   { OrderStatus pay()    { return PAID; }
                OrderStatus cancel() { return CANCELLED; } },
    PAID      { OrderStatus ship()   { return SHIPPED; }
                OrderStatus cancel() { return CANCELLED; } },
    SHIPPED   { OrderStatus deliver() { return DELIVERED; } },
    DELIVERED,
    CANCELLED;

    OrderStatus pay()     { throw invalid("pay"); }
    OrderStatus ship()    { throw invalid("ship"); }
    OrderStatus deliver() { throw invalid("deliver"); }
    OrderStatus cancel()  { throw invalid("cancel"); }

    private IllegalStateException invalid(String action) {
        return new IllegalStateException("Can't " + action + " when " + this);
    }
}

@Entity
class Order {
    @Enumerated(EnumType.STRING)
    private OrderStatus status = OrderStatus.CREATED;      // se guarda como 'PAID', 'SHIPPED'…

    public void ship() {
        status = status.ship();          // lanza error si no está permitido
        shipments.create(this);
    }
}
```

> **¿Cuál usar?** El **enum** es perfecto para transiciones y persistencia. Usa **clases de estado** cuando cada estado tiene mucho comportamiento o necesita dependencias (servicios, repositorios). Para flujos grandes con guardas, eventos y persistencia, mira **Spring Statemachine**.

## State vs. Strategy

Se ven idénticos en UML. La diferencia está en la dinámica:

| | State | Strategy |
| --- | --- | --- |
| Quién cambia el objeto | Los **propios estados** (transiciones) | El **cliente** / la configuración |
| ¿Se conocen entre sí? | Sí: un estado crea el siguiente | No: las estrategias son independientes |
| Cambios durante la vida del objeto | Constantes, a medida que ocurren eventos | Raros, o una vez |
| Modela | Un **ciclo de vida** / máquina de estados | Un **algoritmo** intercambiable |

## Ventajas

- **Sin switches repetidos:** las reglas de cada estado viven en una clase.
- **Ciclo de vida explícito:** leer `PaidState` te dice todo lo que puede hacer un pedido pagado.
- **Es imposible pasar por alto las transiciones inválidas:** lanzan errores claros.
- **Abierto/cerrado:** un estado nuevo es una clase nueva (más las transiciones que llevan a él).
- **Se puede probar:** una clase de prueba por estado, incluidas las acciones prohibidas.

## Desventajas

- **Más clases** para ciclos de vida simples (un enum puede bastar).
- **Las transiciones quedan repartidas** entre las clases de estado; dibuja la máquina de estados en la documentación.
- **Persistencia:** guardas el nombre del estado y debes reconstruir el objeto estado.

## Cuándo usarlo

- ✅ Un objeto con un **ciclo de vida** claro: pedidos, pagos, facturas, tickets, suscripciones, documentos (borrador → revisión → publicado).
- ✅ Muchos métodos con `if/switch` sobre el mismo campo de estado.
- ✅ La misma acción debe comportarse **distinto** según el estado.
- ❌ Dos estados con reglas triviales: un booleano o un enum pequeño está bien.

## Errores comunes

1. Cambiar el campo de estado desde afuera (`order.setStatus(SHIPPED)`), saltándose las reglas.
2. Ignorar en silencio las acciones inválidas en lugar de lanzar un error.
3. Olvidar los estados finales (ahí todo debe rechazarse).
4. Poner los efectos secundarios (correos, cobros) en el lugar equivocado: decide si pertenecen a la transición o a un listener de eventos.
5. Concurrencia: dos peticiones cambiando el estado al mismo tiempo; usa bloqueo optimista (`@Version`).

## Patrones relacionados

- **Strategy:** misma estructura, intención distinta.
- **Observer:** publica un evento en cada transición (`OrderShipped`) para que otros módulos reaccionen.
- **Singleton / Flyweight:** los objetos estado sin estado propio se pueden compartir (eso hace un enum).

## Puntos clave

- State = **una clase (o constante de enum) por estado**, el contexto **delega** en el actual.
- Las **transiciones** las deciden los estados; las acciones inválidas **lanzan error**.
- Usa un **enum** para máquinas de estados compactas; **clases** cuando los estados tienen mucho comportamiento.
- Misma forma que Strategy, otra idea: un **ciclo de vida**, no un algoritmo.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
