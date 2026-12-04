# Command

> **En una frase:** convierte una petición en un **objeto** que contiene todo lo necesario para ejecutarla, para poder **ejecutarla después, encolarla, registrarla, reintentarla o deshacerla**.

**Categoría:** comportamiento · **También conocido como:** Action, Transaction

## El problema

El panel de administración permite a los product managers cambiar precios y ajustar stock. Pidieron tres cosas:

1. **Deshacer**: "Escribí $1.200 en vez de $12.000, y estuvo publicado 10 minutos."
2. **Auditoría**: "¿Quién cambió este precio, y cuándo?"
3. **Programación y reintentos**: "Aplica estos 5.000 precios el viernes a medianoche, y no pierdas ninguno si el servidor se reinicia."

Con llamadas directas a métodos (`catalog.setPrice(sku, price)`), la acción ocurre y **desaparece**. No hay nada que guardar, programar, reintentar ni revertir.

## La solución

Envuelve cada acción en un objeto con una interfaz común (`execute()`, opcionalmente `undo()`). El objeto guarda **los parámetros** y, para deshacer, **el estado anterior**. Un **invocador** ejecuta los objetos sin saber qué hacen, y como son objetos, puede guardarlos en un historial, una cola o una tabla.

![Las tarjetas de comandos se apilan en el historial al ejecutarse; deshacer saca la tarjeta de arriba y el precio del catálogo vuelve al anterior](command.es.svg)

## La estructura

Cuatro roles: **Command** (interfaz), **Comandos concretos**, **Receptor** (hace el trabajo real) e **Invocador** (ejecuta, guarda, deshace). Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "command-uml.json" }
```

## Míralo en acción

```widget
{ "type": "flow", "src": "command-flow.json" }
```

## Ejemplo: acciones de admin que se pueden deshacer

```java
public interface Command {
    void execute();
    void undo();
    String description();                       // para el log de auditoría / la UI
}

public class ChangePriceCommand implements Command {
    private final Catalog catalog;              // el receptor
    private final String sku;
    private final Money newPrice;
    private Money oldPrice;                     // se captura en execute, se usa en undo

    public ChangePriceCommand(Catalog catalog, String sku, Money newPrice) { … }

    public void execute() {
        oldPrice = catalog.priceOf(sku);
        catalog.setPrice(sku, newPrice);
    }

    public void undo() {
        catalog.setPrice(sku, oldPrice);
    }

    public String description() {
        return "Change price of %s from %s to %s".formatted(sku, oldPrice, newPrice);
    }
}

// El invocador
@Component
public class CommandBus {
    private final Deque<Command> history = new ArrayDeque<>();

    public void run(Command command) {
        command.execute();
        history.push(command);
        audit.log(command.description());
    }

    public void undoLast() {
        if (!history.isEmpty()) {
            Command last = history.pop();
            last.undo();
            audit.log("UNDO: " + last.description());
        }
    }
}

// El cliente
bus.run(new ChangePriceCommand(catalog, "SKU-1", Money.of(12_000)));
bus.undoLast();
```

> **Rehacer** es una segunda pila: `undoLast()` apila el comando en `redoStack`, y `redo()` lo ejecuta otra vez.

## Comandos que ya usas: `Runnable` y `Callable`

Cada vez que envías una tarea a un executor, estás usando el patrón Command:

```java
ExecutorService executor = Executors.newFixedThreadPool(4);   // el INVOCADOR
Runnable sendInvoices = () -> invoices.sendPending();          // el COMANDO
executor.submit(sendInvoices);                                 // encolado, se ejecuta después, en otro hilo
```

| Dónde | Comando | Invocador |
| --- | --- | --- |
| `java.util.concurrent` | `Runnable`, `Callable` | `ExecutorService`, `ScheduledExecutorService` |
| Spring | Métodos `@Async`, tareas de `TaskScheduler` | `TaskExecutor` |
| Swing / UI | `Action` (un botón y un menú comparten una acción) | Botones, menús, atajos |
| CQRS / Axon | `PlaceOrderCommand` (un record) | Command bus → command handler |
| Mensajería | Un mensaje en una cola ("haz esto") | El consumidor |

## Command vs. Strategy

| | Command | Strategy |
| --- | --- | --- |
| Representa | **Qué** hacer (una acción, una petición) | **Cómo** calcular algo (un algoritmo) |
| Vida típica | Se crea por petición, a menudo se **guarda** | Normalmente de larga vida, se **reutiliza** |
| Capacidades extra | Encolar, registrar, reintentar, programar, **deshacer** | Cambiar el algoritmo |

## Ventajas

- **Desacoplamiento:** el invocador no sabe qué hace el comando; el cliente no sabe cuándo se ejecuta.
- **Deshacer/rehacer** con un historial de objetos comando.
- **Colas, programación y reintentos:** los comandos se pueden guardar y ejecutar después.
- **Auditoría gratis:** registra cada comando.
- **Comandos compuestos (macros):** un comando que ejecuta una lista de comandos.
- **Abierto/cerrado:** acciones nuevas = clases de comando nuevas.

## Desventajas

- **Más clases:** una por acción (los records y lambdas ayudan).
- **Deshacer bien es difícil:** cambios concurrentes, acciones que no se pueden revertir (enviar un correo, cobrar una tarjeta) necesitan comandos **compensatorios**.
- **La serialización** de comandos guardados requiere cuidado (versionado, referencias a entidades).

## Cuándo usarlo

- ✅ **Deshacer/rehacer**, historial, macros.
- ✅ **Jobs en segundo plano**, programación, colas, reintentos.
- ✅ **Auditoría** de acciones de usuarios.
- ✅ Desacoplar *quién pide* de *quién ejecuta* (acciones de UI, CQRS).
- ❌ Una llamada directa simple que nunca se necesita guardar, retrasar ni revertir.

## Errores comunes

1. Deshacer a ciegas, sobrescribiendo cambios hechos mientras tanto (verifica una versión primero).
2. Comandos que contienen lógica de negocio en lugar de delegar al receptor.
3. Guardar entidades dentro de los comandos en lugar de IDs y valores.
4. Historial sin límite (fuga de memoria): guarda los últimos N comandos.
5. Fingir que las acciones irreversibles se pueden deshacer.

## Patrones relacionados

- **Memento:** guarda el estado del receptor para soportar deshacer.
- **Composite:** comandos macro hechos de otros comandos.
- **Chain of Responsibility:** los comandos pueden viajar por una cadena de manejadores.
- **Strategy:** forma parecida, intención distinta.

## Puntos clave

- Command = **una acción como objeto**: parámetros + `execute()` (+ `undo()`).
- El **invocador** ejecuta comandos sin conocerlos, así puede **encolar, registrar, reintentar y deshacer**.
- `Runnable`/`Callable` + `ExecutorService` son comandos + invocador.
- Deshacer necesita el **estado anterior** y cuidado con los **cambios concurrentes**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
