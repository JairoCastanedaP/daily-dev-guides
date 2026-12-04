# Consumir APIs

> **En una frase:** llama a otras APIs con **`RestClient`** (o una **interfaz HTTP** declarativa), y haz robusta cada integración con **timeouts, mapeo explícito de errores, reintentos cuidadosos y un circuit breaker**.

Hasta ahora tu API era el servidor. En sistemas reales también es un **cliente**: proveedores de pago, tasas de cambio, envíos, otros microservicios. El código para hacer la llamada es fácil; lo difícil es **qué pasa cuando el otro lado está lento o caído**.

## Los clientes HTTP de Spring

![Una línea de tiempo: RestTemplate 2009, WebClient 2017, @HttpExchange 2022, RestClient 2023 marcado como "empieza aquí"](http-clients.es.svg)

| Cliente | Estilo | Úsalo cuando |
| --- | --- | --- |
| **RestClient** ✅ | Síncrono, fluido | Código nuevo en apps Spring MVC (Spring 6.1 / Boot 3.2+) |
| **Interfaz HTTP** (`@HttpExchange`) ✅ | Interfaz declarativa | Quieres clientes estilo Feign sin Spring Cloud |
| WebClient | Reactivo, no bloqueante | Apps WebFlux, streaming, muchas llamadas en paralelo |
| OpenFeign | Interfaz declarativa (Spring Cloud) | Microservicios existentes con Spring Cloud |
| RestTemplate | Síncrono, plantilla | Código legado (modo mantenimiento) |

## RestClient en la práctica

```java
@Configuration
class RatesClientConfig {

    @Bean
    RestClient ratesRestClient(RestClient.Builder builder, RatesProperties props) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(500));        // ⏱ ¡siempre!
        factory.setReadTimeout(Duration.ofSeconds(2));            // ⏱ ¡siempre!

        return builder
                .baseUrl(props.baseUrl())                         // configurada una vez
                .requestFactory(factory)
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + props.apiKey())
                .requestInterceptor(new TraceIdInterceptor())     // encabezados transversales
                .build();
    }
}

@Component
class RatesClient {
    private final RestClient rest;

    RatesClient(RestClient ratesRestClient) { this.rest = ratesRestClient; }

    Optional<BigDecimal> rate(String from, String to) {
        RateResponse body = rest.get()
                .uri(uri -> uri.path("/v1/rates").queryParam("from", from).queryParam("to", to).build())
                .retrieve()
                .onStatus(s -> s.value() == 404, (req, res) -> { throw new UnsupportedCurrencyException(to); })
                .onStatus(HttpStatusCode::is5xxServerError, (req, res) -> { throw new RatesUnavailableException(); })
                .body(RateResponse.class);
        return Optional.ofNullable(body).map(RateResponse::rate);
    }
}

record RateResponse(String from, String to, BigDecimal rate) { }    // solo los campos que necesitas
```

## Declarativo: interfaces HTTP

```java
public interface RatesApi {
    @GetExchange("/v1/rates")
    RateResponse rate(@RequestParam String from, @RequestParam String to);

    @PostExchange("/v1/alerts")
    void createAlert(@RequestBody AlertRequest request);
}

@Bean
RatesApi ratesApi(RestClient ratesRestClient) {
    return HttpServiceProxyFactory
            .builderFor(RestClientAdapter.create(ratesRestClient))
            .build()
            .createClient(RatesApi.class);                         // Spring genera la implementación (¡un proxy!)
}
```

El código que llama solo usa `ratesApi.rate("USD", "COP")`. La misma idea de OpenFeign, integrada en Spring.

## Míralo en acción

Nuestra Orders API actuando como **cliente** de un proveedor de tasas: éxito, límite de frecuencia y un 404:

```widget
{ "type": "http", "src": "client-http.json" }
```

## Diseñar para el fallo

```widget
{ "type": "flow", "src": "resilience-flow.json" }
```

| Herramienta | Protege contra | Regla |
| --- | --- | --- |
| **Timeouts** | Una dependencia lenta que bloquea todos tus hilos | **Cada** llamada: timeout de conexión + de lectura |
| **Mapeo de errores** (`onStatus`) | Que sus 4xx/5xx se vuelvan *tu* 500 | Traducir a excepciones/resultados de dominio |
| **Reintento con backoff** | Fallos cortos y temporales | Solo llamadas **idempotentes** (o con `Idempotency-Key`); respeta `Retry-After` |
| **Circuit breaker** | Martillar un servicio caído | Abrir tras N% de fallos, fallar rápido, probar después |
| **Respaldo** | Indisponibilidad total | Valor en caché, por defecto, o una respuesta degradada clara |
| **Bulkhead / rate limiter** | Que una dependencia se coma todos los recursos | Limitar llamadas concurrentes por dependencia |

Con **Resilience4j** (starter de Spring Boot) son anotaciones:

```java
@Retry(name = "rates")
@CircuitBreaker(name = "rates", fallbackMethod = "cachedRate")
public BigDecimal rate(String from, String to) {
    return ratesApi.rate(from, to).rate();
}

private BigDecimal cachedRate(String from, String to, Throwable cause) {
    log.warn("Rates provider unavailable, using cached rate", cause);
    return rateCache.lastKnown(from, to);
}
```

```yaml
resilience4j:
  retry.instances.rates: { max-attempts: 3, wait-duration: 300ms, enable-exponential-backoff: true }
  circuitbreaker.instances.rates: { failure-rate-threshold: 50, wait-duration-in-open-state: 30s, sliding-window-size: 20 }
```

> Anotaciones como `@Retry` y `@CircuitBreaker` funcionan mediante **proxies**, así que aplican las mismas reglas que con `@Transactional` (sin autoinvocación).

## Probar integraciones

```java
@RestClientTest(RatesClient.class)
class RatesClientTest {
    @Autowired RatesClient client;
    @Autowired MockRestServiceServer server;

    @Test
    void mapsA404ToUnsupportedCurrency() {
        server.expect(requestTo(containsString("/v1/rates")))
              .andRespond(withStatus(HttpStatus.NOT_FOUND));
        assertThatThrownBy(() -> client.rate("USD", "XYZ"))
              .isInstanceOf(UnsupportedCurrencyException.class);
    }
}
```

**WireMock** levanta un servidor HTTP falso y puede simular **demoras** (`withFixedDelay(5000)`) y fallos, que es la única forma de probar de verdad timeouts, reintentos y circuit breakers.

## Errores comunes

1. **Sin timeouts** (la causa clásica de caídas en cascada).
2. Reintentar llamadas no idempotentes (cobros dobles).
3. Dejar que los errores externos se vuelvan `500` en tu API.
4. Mapear todo el modelo de respuesta del proveedor dentro de tu dominio.
5. Crear un cliente nuevo por llamada en lugar de un bean configurado.
6. Registrar en los logs llaves de API o respuestas completas con datos personales.

## Puntos clave

- Usa **`RestClient`** para código síncrono nuevo; **interfaces HTTP** para clientes declarativos; WebClient para apps reactivas.
- Configura **URL base, autenticación y timeouts una vez**, en un bean.
- **Mapea** los códigos de estado externos a resultados de dominio.
- **Reintenta** solo llamadas idempotentes; agrega un **circuit breaker** y un **respaldo**.
- Prueba los fallos con **MockRestServiceServer** o **WireMock**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
