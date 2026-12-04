# Decorator

> **In one sentence:** wrap an object in another object **with the same interface** to add behavior before or after it, and stack as many layers as you need.

**Category:** structural · **Also known as:** Wrapper

## The problem

`HttpRateProvider` gets exchange rates from an external API. Then the requirements arrive, one by one:

- "The API sometimes times out: **retry** up to 3 times."
- "We call it too often: **cache** the rates for 10 minutes."
- "We need to know how slow it is: **log** every call with its duration."

Option 1: put everything in the same class → a 600-line class mixing HTTP, retries, caching and logging.
Option 2: inheritance → `CachingHttpRateProvider`, `RetryingCachingHttpRateProvider`, `LoggingRetryingCachingHttpRateProvider`… With 3 behaviors you need **7 subclasses** to cover every combination, and you can't change the combination at runtime.

## The solution

Each behavior becomes a small class that:

1. **implements the same interface** (`RateProvider`), so it can be used anywhere a `RateProvider` is expected, and
2. **holds another `RateProvider`** inside, and **delegates** to it, adding its own behavior before and/or after.

Because every layer looks the same from outside, you can **stack them** like Russian dolls.

![Concentric layers: Http at the core, then Retrying, Caching and Logging; a call travels in and back out](decorator.svg)

## The structure

Note the key detail in the diagram: the decorator **implements** the interface **and** **wraps** an instance of it (two arrows between the same boxes). Press **Play**:

```widget
{ "type": "uml", "src": "decorator-uml.json" }
```

## See it in action

The first call of the day, with one timeout:

```widget
{ "type": "flow", "src": "decorator-flow.json" }
```

## Example: exchange rates

```java
public interface RateProvider {
    BigDecimal rate(String from, String to);
}

// The real work
public class HttpRateProvider implements RateProvider {
    private final RestClient rest;
    public BigDecimal rate(String from, String to) {
        return rest.get().uri("/rates/{f}/{t}", from, to).retrieve().body(BigDecimal.class);
    }
}

// Base decorator: same interface + a wrapped instance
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

Building the stack **in one place**:

```java
@Configuration
class RatesConfig {
    @Bean
    RateProvider rateProvider(RestClient rest) {
        return new LoggingRateProvider(            // outer: sees every call
                   new CachingRateProvider(        // stops repeated calls here
                       new RetryingRateProvider(   // closest to the network
                           new HttpRateProvider(rest))));
    }
}
```

> **The order matters.** With the cache *outside* the retries, a cached value never touches the retry logic. With logging *outside* the cache, you log every call; *inside*, only the real API calls.

## Decorators you already use

| Where | Decorator |
| --- | --- |
| Java I/O | `new BufferedReader(new InputStreamReader(new FileInputStream(file)))`: buffering and decoding are layers around a stream |
| Compression | `new GZIPOutputStream(new FileOutputStream("data.gz"))` |
| Collections | `Collections.unmodifiableList(list)`, `Collections.synchronizedList(list)` |
| Servlets | `HttpServletRequestWrapper`: wrap the request to change headers or the body |
| Spring | `TransactionAwareDataSourceProxy`, `LazyConnectionDataSourceProxy` wrap a `DataSource` |
| Spring HTTP | `ClientHttpRequestInterceptor` / `ExchangeFilterFunction`: layers around every HTTP call |

## Decorator vs. Proxy vs. Adapter

| | Decorator | Proxy | Adapter |
| --- | --- | --- | --- |
| Interface | Same | Same | **Different** |
| Intent | **Add** behavior | **Control** access (lazy, security, transactions, remote) | **Convert** an interface |
| Who creates it | Usually your code, stacked explicitly | Often a framework (Spring AOP, Hibernate) | Your code |
| Layers | Many, any order | Usually one | One |

## Advantages

- **Open/Closed:** new behavior without touching `HttpRateProvider`.
- **Single Responsibility:** each decorator does one thing and is ~30 lines.
- **Flexible combinations** at runtime or in configuration; no subclass explosion.
- **Easy to test:** each decorator is tested with a fake wrapped provider.

## Disadvantages

- **Many small objects:** stack traces and debugging go through several layers.
- **Order bugs:** the wrong order can make a layer useless (e.g. retrying cached values).
- **Identity:** the decorated object is not `==` the original, and `instanceof HttpRateProvider` fails.
- **Boilerplate** when the interface has many methods (each decorator must delegate all of them).

## When to use it

- ✅ **Cross-cutting concerns** around a component: logging, caching, retries, metrics, rate limiting, compression, encryption.
- ✅ Behaviors that must be **combined in different ways** or turned on/off by configuration.
- ✅ You can't (or shouldn't) modify the original class.
- ❌ The interface is huge (consider AOP or a proxy) or there's only one fixed behavior (just put it in the class).

## Common mistakes

1. Forgetting to delegate in one method, so a layer silently "swallows" calls.
2. Putting the layers in the wrong order.
3. Decorators that depend on each other's internal state.
4. Building the stack in many places instead of one configuration class.
5. Using inheritance for every combination (class explosion).

## Related patterns

- **Proxy:** same structure, different intent (access control).
- **Composite:** also uses "an object that contains objects of the same interface", but to build trees, not layers.
- **Chain of Responsibility:** handlers can stop the chain; decorators always delegate.
- **Strategy:** changes the *guts* of an object; Decorator changes its *skin*.

## Key takeaways

- Decorator = **same interface + wraps an instance + adds behavior**.
- Stack layers like **Russian dolls**; the client never notices.
- Replaces subclass explosions with **composition**.
- Java I/O streams are the textbook example.
- **Build the stack in one place** and think about the order.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
