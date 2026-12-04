# Configuration & Profiles

> **In one sentence:** build the jar **once** and change its behavior per environment with **external configuration**: `application.yml` for defaults, **profiles** for environment differences, **environment variables** for secrets, all bound into **typed, validated** `@ConfigurationProperties` records.

## The problem

```java
private static final String RATES_URL = "https://rates.io";   // and in staging? and on your laptop?
private static final String API_KEY = "sk_live_9f…";          // 😱 in Git
```

Hard-coded values mean a new build per environment, and secrets in the repository forever.

## application.yml

```yaml
server:
  port: 8080

spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/orders
    username: orders
    password: ${DB_PASSWORD}          # placeholder: read from the environment

app:
  rates:
    base-url: https://rates.io
    timeout: 2s                       # converted to a Duration
```

`.properties` works too (`app.rates.timeout=2s`). YAML is easier to read for nested values.

## Who wins? Precedence

The same key can be defined in many places. Spring Boot merges them in a fixed order, and the **higher source wins**:

![Four stacked layers: application.yml with 8080, application-prod.yml with 8443, the environment variable SERVER_PORT=9000 and an unset command-line argument; the result is 9000](precedence.svg)

Simplified order (highest first):

1. Command-line arguments: `--server.port=9090`
2. Environment variables: `SERVER_PORT=9000`
3. Profile files **outside** the jar, then profile files inside: `application-prod.yml`
4. `application.yml` outside the jar, then inside
5. Defaults in code

> That's why ops can change a value **without a new build**, and why "I changed the file but nothing happened" usually means an environment variable is overriding it.

## Profiles

```yaml
# application-dev.yml
spring.datasource.url: jdbc:h2:mem:orders
logging.level.com.shop: DEBUG

# application-prod.yml
server.port: 8443
logging.level.root: WARN
```

```bash
SPRING_PROFILES_ACTIVE=prod java -jar orders.jar      # or --spring.profiles.active=prod
```

```java
@Bean @Profile("dev")
EmailSender consoleSender() { return new ConsoleEmailSender(); }   // prints emails in dev

@Bean @Profile("prod")
EmailSender smtpSender(MailProperties props) { … }                 // really sends them in prod
```

Watch what happens when the app starts with the `prod` profile:

```widget
{ "type": "flow", "src": "profiles-flow.json" }
```

## @ConfigurationProperties: typed configuration

![application.yml and an environment variable flow into a validated RatesProperties record with baseUrl, timeout and apiKey](binding.svg)

```java
@ConfigurationProperties("app.rates")
@Validated
public record RatesProperties(
        @NotNull URI baseUrl,
        @DefaultValue("2s") Duration timeout,
        @NotBlank String apiKey) { }

@SpringBootApplication
@ConfigurationPropertiesScan                      // registers every @ConfigurationProperties record
public class OrdersApplication { … }

@Component
class RatesClient {
    RatesClient(RatesProperties props) { … }      // injected like any bean
}
```

| | `@Value("${app.rates.timeout}")` | `@ConfigurationProperties` |
| --- | --- | --- |
| Grouping | One value at a time | A whole block in one record |
| Types | Basic conversion | `Duration`, `DataSize`, `URI`, lists, maps, nested records |
| Validation | No | `@Validated` + Bean Validation → **fails at startup** |
| IDE support | No | Autocompletion (with the configuration processor) |
| Good for | One-off values | Everything else ✅ |

**Relaxed binding:** `app.rates.base-url`, `app.rates.baseUrl` and the env variable `APP_RATES_BASEURL` all map to the same field.

## Secrets

- **Never** commit passwords, tokens or API keys, not even in `application-prod.yml`.
- Reference them: `password: ${DB_PASSWORD}`. The value comes from an environment variable, a Kubernetes Secret, or a secret manager (Vault, AWS Secrets Manager, Azure Key Vault).
- If a secret reaches Git, **rotate it**: deleting the line doesn't remove it from history.
- Personal settings: `application-local.yml` in `.gitignore`, run with the `local` profile.

## Where does this value come from?

With Actuator, `/actuator/env` shows every property source and which one provides each key (secrets masked). `/actuator/configprops` shows your bound `@ConfigurationProperties`.

## Common mistakes

1. **Secrets in the repository.**
2. A different **build** per environment instead of one jar + configuration.
3. `if (profile == "prod")` checks inside business logic: depend on **values or beans**, not on the environment's name.
4. Dozens of `@Value` fields instead of one `@ConfigurationProperties` record.
5. No validation: a missing URL becomes a `NullPointerException` on the first request.
6. Too many profiles (`prod-eu-v2-test`): keep a few, and put the differences in variables.

## Key takeaways

- **One jar, many environments**: only the configuration changes.
- Higher sources win: **command line > environment > profile files > application.yml**.
- **Profiles** hold environment differences; `@Profile` switches beans.
- Group settings in **`@ConfigurationProperties` records** and validate them: **fail fast**.
- Secrets come from the **environment or a secret manager**, never from Git.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
