# JVM por dentro: memoria y GC

> **En una frase:** la JVM carga tus clases de forma **perezosa** mediante una cadena de **class loaders**, guarda los **objetos en el heap** (compartido) y las **llamadas a métodos en una pila por hilo**, libera los objetos inalcanzables con un **recolector de basura generacional** y vuelve rápido el código caliente con el **compilador JIT**.

**Cobertura OCP 1Z0-830:** ciclo de vida de los objetos y **elegibilidad para la recolección de basura** (un clásico del examen), pila vs. heap, `System.gc()`. Más allá del examen: áreas de memoria, generaciones, recolectores, carga de clases, JIT y las herramientas que usarás en producción.

## 1. Áreas de memoria

![El heap con Eden, dos espacios survivor y la generación vieja, compartido por todos los hilos; metaspace y code cache fuera del heap; una pila por hilo con sus marcos](memory-areas.es.svg)

| Área | Guarda | ¿Compartida? | Error cuando se llena |
| --- | --- | --- | --- |
| **Heap** | Todos los objetos y arreglos | ✅ por todos los hilos | `OutOfMemoryError: Java heap space` |
| **Pila** (una por hilo) | Marcos: variables locales, parámetros, referencias, dirección de retorno | ❌ | `StackOverflowError` |
| **Metaspace** | Metadatos de clases (métodos, campos, bytecode) | ✅ | `OutOfMemoryError: Metaspace` |
| **Code cache** | Código nativo producido por el JIT | ✅ | Baja el rendimiento |

```java
void process() {
    int count = 5;                     // pila: el valor 5
    Order order = new Order(42);       // pila: la referencia · heap: el objeto Order
    List<Order> list = List.of(order); // heap: la lista; pila: otra referencia
}                                      // el marco desaparece; los objetos pueden volverse inalcanzables
```

## 2. ¿Cuándo se puede recolectar un objeto?

Un objeto es **elegible para la recolección de basura** cuando **ninguna referencia viva lo alcanza** desde una raíz del GC (variables locales en pilas activas, campos static, hilos vivos).

![Cuatro líneas de código: después de a = b la primera Order no tiene referencias y se vuelve elegible; después de b = null la segunda Order sigue alcanzable mediante a](eligibility.es.svg)

**Formas en que un objeto se vuelve elegible:**

```java
Order o = new Order(1);
o = null;                         // 1. la referencia se pone en null
o = new Order(2);                 // 2. la referencia apunta a otro objeto (Order 1 es elegible)
void m() { Order t = new Order(3); }   // 3. la variable sale de alcance cuando m() termina
Order a = new Order(4), b = new Order(5);
a.partner = b; b.partner = a;
a = b = null;                     // 4. una isla de objetos: se referencian entre sí pero nadie los alcanza → elegibles
```

- **Elegible ≠ recolectado:** el GC decide **cuándo** (quizá nunca, si sobra memoria).
- `System.gc()` es solo una **sugerencia**. `finalize()` está obsoleto: nunca dependas de él.

## 3. Recolección generacional

![Los objetos nacen en Eden; en un GC menor la mayoría muere, los sobrevivientes envejecen en los espacios survivor y los suficientemente viejos se promueven a la generación vieja](gc.es.svg)

| Recolector | Objetivo | Cuándo |
| --- | --- | --- |
| **G1** (por defecto) | Equilibrio entre rendimiento y pausas | La mayoría de aplicaciones |
| **ZGC** | Pausas de alrededor de un milisegundo, incluso con heaps enormes | Servicios sensibles a la latencia |
| **Parallel** | Máximo rendimiento, pausas más largas | Jobs batch |
| **Serial** | Simple, de un solo hilo | Contenedores pequeños, heaps diminutos |

```bash
java -Xms512m -Xmx2g -Xss1m -XX:+UseZGC -Xlog:gc -XX:+HeapDumpOnOutOfMemoryError -jar app.jar
```

## 4. Carga de clases

```widget
{ "type": "flow", "src": "classload-flow.json" }
```

| Fase | Qué pasa |
| --- | --- |
| **Carga** | Encontrar los bytes del `.class` (con delegación al padre primero) |
| **Enlace** | **Verificar** el bytecode, **preparar** los campos static con valores por defecto, **resolver** referencias |
| **Inicialización** | Ejecutar los inicializadores static y los bloques `static { }`, una vez, en el primer uso activo |

`ClassNotFoundException`: pediste una clase por nombre (`Class.forName`) y no está. `NoClassDefFoundError`: una clase que existía al compilar falta en ejecución.

## 5. El compilador JIT

1. La JVM empieza **interpretando** el bytecode (arranque rápido).
2. Cuenta cuántas veces corre cada método; los métodos **calientes** se compilan a código nativo con **C1** (rápido) y luego con **C2** (muy optimizado): inlining, análisis de escape, desenrollado de ciclos…
3. Por eso los benchmarks necesitan un **calentamiento**, y por eso las primeras peticiones a una instancia nueva son más lentas.

## 6. Herramientas para producción

| Herramienta | Úsala para |
| --- | --- |
| `jcmd <pid> GC.heap_info` / `Thread.print` | Inspeccionar una JVM en ejecución |
| `jstat -gc <pid> 1s` | Ver la actividad del GC en vivo |
| Heap dump (`jcmd <pid> GC.heap_dump`) + Eclipse MAT / VisualVM | Encontrar fugas de memoria |
| **Java Flight Recorder** (`-XX:StartFlightRecording`) + JDK Mission Control | Perfilado con muy poco impacto |
| Métricas de la JVM con Actuator / Micrometer | Heap, pausas del GC e hilos en tableros |

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| "¿Cuántos objetos son elegibles después de la línea X?" | Dibuja las referencias después de **cada** línea |
| Reasignar una referencia | El objeto anterior puede volverse elegible |
| Objetos que se referencian entre sí | Siguen siendo elegibles si son inalcanzables (islas) |
| Literales `String` | Viven en el pool de Strings; normalmente no se cuentan como elegibles en el examen |
| `System.gc()` | No garantiza nada |
| Elegible vs. recolectado | Elegible no significa que haya sido (o vaya a ser) recolectado |
| Variables locales | Viven en la pila hasta que el método termina |
| `finalize()` | Obsoleto; puede no ejecutarse nunca |

## Puntos clave

- **Objetos → heap** (compartido); **variables locales y llamadas → una pila por hilo**.
- Un objeto es **elegible para el GC** cuando ninguna referencia viva puede alcanzarlo; no puedes forzar la recolección.
- **GC generacional**: la mayoría de objetos muere joven en Eden; los sobrevivientes se promueven a la generación vieja. **G1** es el de por defecto, **ZGC** para pausas bajas.
- Las clases se cargan de forma **perezosa** con **delegación al padre primero**: cargar → enlazar → inicializar.
- El **JIT** compila el código caliente en ejecución: Java se vuelve más rápido después de calentar.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
