# Auto-configuration & Starters

> **In one sentence:** **starters** bring a coherent set of libraries in one dependency, and **auto-configuration** looks at what's on the classpath and in your properties to create sensible default beans, **backing off** whenever you define your own.

## The problem

Before Spring Boot, a web app with a database needed a web server installed separately, an XML or Java config for the `DispatcherServlet`, Jackson message converters, a `DataSource`, an `EntityManagerFactory`, a transaction manager… and compatible versions of 30 libraries. Every project copied the same 200 lines.

## The solution

![@SpringBootApplication splits into @SpringBootConfiguration, @EnableAutoConfiguration and @ComponentScan; spring-boot-starter-web brings spring-webmvc, tomcat-embed, jackson-databind, hibernate-validator and logback](boot-app.svg)

```java
@SpringBootApplication
public class OrdersApplication {
    public static void main(String[] args) {
        SpringApplication.run(OrdersApplication.class, args);
    }
}
```

| Piece | What it does |
| --- | --- |
| **Starter** (`spring-boot-starter-web`, `-data-jpa`, `-security`…) | One dependency → a tested set of libraries with compatible versions |
| **Dependency management** (parent / BOM) | You don't write versions; upgrading Boot upgrades them all together |
| **Auto-configuration** | Classes that create default beans **if** certain conditions are true |
| **Embedded server** | Tomcat runs **inside** your jar: `java -jar app.jar` and that's it |

## What happens at startup

```widget
{ "type": "flow", "src": "startup-flow.json" }
```

## Conditions: the heart of auto-configuration

![A report with five auto-configurations: DataSource applied (driver found), Jackson skipped (you defined your own ObjectMapper), Mongo skipped (no driver), web server applied, Flyway applied](conditions.svg)

| Condition | The bean is created only if… |
| --- | --- |
| `@ConditionalOnClass` | A class is on the classpath (the library is present) |
| `@ConditionalOnMissingClass` | A class is **not** on the classpath |
| `@ConditionalOnBean` | A bean of some type already exists |
| `@ConditionalOnMissingBean` | **You** haven't defined a bean of that type → your beans win |
| `@ConditionalOnProperty` | A property has a given value (`feature.x.enabled=true`) |
| `@ConditionalOnWebApplication` | The app is a web application |

## Overriding the defaults

From least to most effort:

```yaml
# 1. A property: most behavior is tunable
spring:
  jackson:
    default-property-inclusion: non_null
  datasource:
    hikari:
      maximum-pool-size: 20
```

```java
// 2. A customizer: tweak Boot's bean without replacing it
@Bean
Jackson2ObjectMapperBuilderCustomizer dates() {
    return builder -> builder.featuresToDisable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
}

// 3. Your own bean: @ConditionalOnMissingBean makes Boot's default back off
@Bean
ObjectMapper objectMapper() { … }
```

```java
// 4. Exclude an auto-configuration completely
@SpringBootApplication(exclude = DataSourceAutoConfiguration.class)
```

> Prefer properties and customizers. Replacing a whole bean also replaces everything Boot configured on it.

## "Why isn't my bean there?"

Run with `--debug` (or `debug=true`) and read the **CONDITIONS EVALUATION REPORT**:

```text
Positive matches:
   DataSourceAutoConfiguration matched:
      - @ConditionalOnClass found required classes 'javax.sql.DataSource' (OnClassCondition)

Negative matches:
   MongoAutoConfiguration:
      Did not match:
         - @ConditionalOnClass did not find required class 'com.mongodb.client.MongoClient'
```

With Actuator, the same information is at `/actuator/conditions`.

## Writing your own starter

Press **Play** to see the anatomy of an auto-configuration:

```widget
{ "type": "uml", "src": "starter-uml.json" }
```

Great for **internal libraries**: an audit client, a common security setup or logging format, shared by many services, with defaults each team can override.

## Common mistakes

1. Adding a starter "just in case": `starter-data-jpa` without a database makes the app **fail at startup** (it wants a `DataSource`).
2. Writing **versions** for dependencies Boot already manages (version conflicts).
3. Replacing a whole bean when **one property** was enough.
4. Thinking auto-configuration is "magic": it's just `@Configuration` classes with `@Conditional`, and `--debug` explains every decision.
5. In your own starter: forgetting `@ConditionalOnMissingBean`, so users can't override your bean.

## Key takeaways

- `@SpringBootApplication` = configuration + **auto-configuration** + component scan.
- **Starters** bring libraries; **auto-configuration** turns them into beans.
- Every auto-configuration is guarded by **conditions**: class present? property set? bean missing?
- **Your beans win**: Boot backs off with `@ConditionalOnMissingBean`.
- Override with properties → customizers → your own bean → exclude. Debug with `--debug`.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
