# Decorator

> **En una frase:** envuelve un objeto en otro objeto **con la misma interfaz** para agregar comportamiento antes o después de él, y apila tantas capas como necesites.

**Categoría:** estructural · **También conocido como:** Wrapper (envoltorio)

## El problema

`HttpRateProvider` obtiene tasas de cambio de una API externa. Luego llegan los requisitos, uno por uno:

- "La API a veces hace timeout: **reintenta** hasta 3 veces."
- "La llamamos demasiado: **guarda en caché** las tasas por 10 minutos."
- "Necesitamos saber qué tan lenta es: **registra en el log** cada llamada con su duración."

Opción 1: meter todo en la misma clase → una clase de 600 líneas que mezcla HTTP, reintentos, caché y logs.
Opción 2: herencia → `CachingHttpRateProvider`, `RetryingCachingHttpRateProvider`, `LoggingRetryingCachingHttpRateProvider`… Con 3 comportamientos necesitas **7 subclases** para cubrir cada combinación, y no puedes cambiar la combinación en tiempo de ejecución.

## La solución

Cada comportamiento se vuelve una clase pequeña que:

1. **implementa la misma interfaz** (`RateProvider`), así puede usarse donde se espere un `RateProvider`, y
2. **contiene otro `RateProvider`** adentro, y le **delega** el trabajo, agregando su propio comportamiento antes y/o después.

Como cada capa se ve igual desde afuera, puedes **apilarlas** como muñecas rusas.

![Capas concéntricas: Http en el centro, luego Retrying, Caching y Logging; una llamada entra y vuelve a salir](decorator.es.svg)

## La estructura

Fíjate en el detalle clave del diagrama: el decorador **implementa** la interfaz **y** **envuelve** una instancia de ella (dos flechas entre las mismas cajas). Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "decorator-uml.json" }
```

## Míralo en acción

La primera llamada del día, con un timeout:

```widget
{ "type": "flow", "src": "decorator-flow.json" }
```

## Ejemplo: tasas de cambio

```java
public interface RateProvider {
    BigDecimal rate(String from, String to);
}

// El trabajo real
public class HttpRateProvider implements RateProvider {
    private final RestClient rest;
    public BigDecimal rate(String from, String to) {
        return rest.get().uri("/rates/{f}/{t}", from, to).retrieve().body(BigDecimal.class);
    }
}

// Decorador base: misma interfaz + una instancia envuelta
public abstract class RateProviderDecorator implements RateProvider {
    protected final RateProvider wrapped;
    protected RateProviderDecorator(RateProvider wrapped) { this.wrapped = wrapped; }
}

public class CachingRateProvider extends RateProviderDecorator {
    private final Map<String, BigDecimal> cache = new ConcurrentHashMap<>();
    public CachingRateProvider(RateProvider wrapped) { super(wrapped); }

    public BigDecimal rate(String from, String to) {
        return cache.computeIfAbsent(from + "->" + to, k -> wrapped.rate(from, to));
    }
}

public class RetryingRateProvider extends RateProviderDecorator {
    public RetryingRateProvider(RateProvider wrapped) { super(wrapped); }

    public BigDecimal rate(String from, String to) {
        for (int attempt = 1; ; attempt++) {
            try {
                return wrapped.rate(from, to);
            } catch (RestClientException e) {
                if (attempt == 3) throw e;
            }
        }
    }
}

public class LoggingRateProvider extends RateProviderDecorator {
    public LoggingRateProvider(RateProvider wrapped) { super(wrapped); }

    public BigDecimal rate(String from, String to) {
        long start = System.nanoTime();
        BigDecimal result = wrapped.rate(from, to);
        log.info("rate {}->{} = {} in {} ms", from, to, result, (System.nanoTime() - start) / 1_000_000);
        return result;
    }
}
```

Armar la pila **en un solo lugar**:

```java
@Configuration
class RatesConfig {
    @Bean
    RateProvider rateProvider(RestClient rest) {
        return new LoggingRateProvider(            // externa: ve todas las llamadas
                   new CachingRateProvider(        // detiene aquí las llamadas repetidas
                       new RetryingRateProvider(   // la más cercana a la red
                           new HttpRateProvider(rest))));
    }
}
```

> **El orden importa.** Con la caché *afuera* de los reintentos, un valor en caché nunca toca la lógica de reintentos. Con el log *afuera* de la caché registras todas las llamadas; *adentro*, solo las llamadas reales a la API.

## Decoradores que ya usas

| Dónde | Decorador |
| --- | --- |
| Java I/O | `new BufferedReader(new InputStreamReader(new FileInputStream(file)))`: el buffer y la decodificación son capas alrededor de un stream |
| Compresión | `new GZIPOutputStream(new FileOutputStream("data.gz"))` |
| Colecciones | `Collections.unmodifiableList(list)`, `Collections.synchronizedList(list)` |
| Servlets | `HttpServletRequestWrapper`: envuelve la petición para cambiar encabezados o el cuerpo |
| Spring | `TransactionAwareDataSourceProxy`, `LazyConnectionDataSourceProxy` envuelven un `DataSource` |
| Spring HTTP | `ClientHttpRequestInterceptor` / `ExchangeFilterFunction`: capas alrededor de cada llamada HTTP |

## Decorator vs. Proxy vs. Adapter

| | Decorator | Proxy | Adapter |
| --- | --- | --- | --- |
| Interfaz | La misma | La misma | **Distinta** |
| Intención | **Agregar** comportamiento | **Controlar** el acceso (perezoso, seguridad, transacciones, remoto) | **Convertir** una interfaz |
| Quién lo crea | Normalmente tu código, apilado explícitamente | A menudo un framework (Spring AOP, Hibernate) | Tu código |
| Capas | Muchas, en cualquier orden | Normalmente una | Una |

## Ventajas

- **Abierto/cerrado:** comportamiento nuevo sin tocar `HttpRateProvider`.
- **Responsabilidad única:** cada decorador hace una cosa y tiene ~30 líneas.
- **Combinaciones flexibles** en ejecución o en configuración; sin explosión de subclases.
- **Fácil de probar:** cada decorador se prueba con un proveedor envuelto falso.

## Desventajas

- **Muchos objetos pequeños:** las trazas y la depuración pasan por varias capas.
- **Bugs de orden:** un orden equivocado puede volver inútil una capa (p. ej. reintentar valores en caché).
- **Identidad:** el objeto decorado no es `==` al original, y `instanceof HttpRateProvider` falla.
- **Código repetitivo** cuando la interfaz tiene muchos métodos (cada decorador debe delegarlos todos).

## Cuándo usarlo

- ✅ **Aspectos transversales** alrededor de un componente: logs, caché, reintentos, métricas, límite de frecuencia, compresión, cifrado.
- ✅ Comportamientos que deben **combinarse de distintas formas** o activarse/desactivarse por configuración.
- ✅ No puedes (o no deberías) modificar la clase original.
- ❌ La interfaz es enorme (considera AOP o un proxy) o solo hay un comportamiento fijo (ponlo en la clase).

## Errores comunes

1. Olvidar delegar en un método, así una capa "se traga" llamadas en silencio.
2. Poner las capas en el orden equivocado.
3. Decoradores que dependen del estado interno de otros.
4. Armar la pila en muchos lugares en vez de en una sola clase de configuración.
5. Usar herencia para cada combinación (explosión de clases).

## Patrones relacionados

- **Proxy:** misma estructura, intención distinta (control de acceso).
- **Composite:** también usa "un objeto que contiene objetos de la misma interfaz", pero para construir árboles, no capas.
- **Chain of Responsibility:** los manejadores pueden detener la cadena; los decoradores siempre delegan.
- **Strategy:** cambia las *entrañas* de un objeto; Decorator cambia su *piel*.

## Puntos clave

- Decorator = **misma interfaz + envuelve una instancia + agrega comportamiento**.
- Apila capas como **muñecas rusas**; el cliente nunca lo nota.
- Reemplaza las explosiones de subclases con **composición**.
- Los streams de Java I/O son el ejemplo de libro.
- **Arma la pila en un solo lugar** y piensa en el orden.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
