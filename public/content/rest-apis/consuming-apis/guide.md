# Consuming APIs

> **In one sentence:** call other APIs with **`RestClient`** (or a declarative **HTTP interface**), and make every integration robust with **timeouts, explicit error mapping, careful retries and a circuit breaker**.

So far your API was the server. In real systems it's also a **client**: payment providers, exchange rates, shipping, other microservices. The code to make the call is easy; the hard part is **what happens when the other side is slow or down**.

## Spring's HTTP clients

![A timeline: RestTemplate 2009, WebClient 2017, @HttpExchange 2022, RestClient 2023 marked as "start here"](http-clients.svg)

| Client | Style | Use it when |
| --- | --- | --- |
| **RestClient** ✅ | Synchronous, fluent | New code in Spring MVC apps (Spring 6.1 / Boot 3.2+) |
| **HTTP interface** (`@HttpExchange`) ✅ | Declarative interface | You want Feign-style clients without Spring Cloud |
| WebClient | Reactive, non-blocking | WebFlux apps, streaming, many parallel calls |
| OpenFeign | Declarative interface (Spring Cloud) | Existing Spring Cloud microservices |
| RestTemplate | Synchronous, template | Legacy code (maintenance mode) |

## RestClient in practice

```java
@Configuration
class RatesClientConfig {

    @Bean
    RestClient ratesRestClient(RestClient.Builder builder, RatesProperties props) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(500));        // ⏱ always!
        factory.setReadTimeout(Duration.ofSeconds(2));            // ⏱ always!

        return builder
                .baseUrl(props.baseUrl())                         // configured once
                .requestFactory(factory)
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + props.apiKey())
                .requestInterceptor(new TraceIdInterceptor())     // cross-cutting headers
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

record RateResponse(String from, String to, BigDecimal rate) { }    // only the fields you need
```

## Declarative: HTTP interfaces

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
            .createClient(RatesApi.class);                         // Spring generates the implementation (a proxy!)
}
```

The calling code just uses `ratesApi.rate("USD", "COP")`. Same idea as OpenFeign, built into Spring.

## See it in action

Our Orders API acting as a **client** of a rate provider: success, rate limiting and a 404:

```widget
{ "type": "http", "src": "client-http.json" }
```

## Designing for failure

```widget
{ "type": "flow", "src": "resilience-flow.json" }
```

| Tool | Protects against | Rule |
| --- | --- | --- |
| **Timeouts** | A slow dependency blocking all your threads | **Every** call: connect + read timeout |
| **Error mapping** (`onStatus`) | Their 4xx/5xx turning into *your* 500 | Translate to domain exceptions/results |
| **Retry with backoff** | Short, temporary failures | Only **idempotent** calls (or with an `Idempotency-Key`); respect `Retry-After` |
| **Circuit breaker** | Hammering a service that is down | Open after N% failures, fail fast, probe later |
| **Fallback** | Total unavailability | Cached value, default, or a clear degraded response |
| **Bulkhead / rate limiter** | One dependency eating all resources | Limit concurrent calls per dependency |

With **Resilience4j** (Spring Boot starter) these are annotations:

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

> Annotations like `@Retry` and `@CircuitBreaker` work through **proxies**, so the same rules as `@Transactional` apply (no self-invocation).

## Testing integrations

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

**WireMock** runs a fake HTTP server and can simulate **delays** (`withFixedDelay(5000)`) and failures, which is the only way to really test timeouts, retries and circuit breakers.

## Common mistakes

1. **No timeouts** (the classic cause of cascading outages).
2. Retrying non-idempotent calls (double charges).
3. Letting external errors become `500` in your API.
4. Mapping the provider's entire response model into your domain.
5. Creating a new client per call instead of a configured bean.
6. Logging API keys or full responses with personal data.

## Key takeaways

- Use **`RestClient`** for new synchronous code; **HTTP interfaces** for declarative clients; WebClient for reactive apps.
- Configure **base URL, auth and timeouts once**, in a bean.
- **Map** external status codes to domain results.
- **Retry** only idempotent calls; add a **circuit breaker** and a **fallback**.
- Test failures with **MockRestServiceServer** or **WireMock**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
