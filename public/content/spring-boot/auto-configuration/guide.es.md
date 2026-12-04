# Auto-configuración y starters

> **En una frase:** los **starters** traen un conjunto coherente de librerías en una dependencia, y la **auto-configuración** mira lo que hay en el classpath y en tus propiedades para crear beans por defecto razonables, **retirándose** cada vez que defines los tuyos.

## El problema

Antes de Spring Boot, una app web con base de datos necesitaba un servidor web instalado aparte, configuración XML o Java para el `DispatcherServlet`, conversores de mensajes de Jackson, un `DataSource`, un `EntityManagerFactory`, un gestor de transacciones… y versiones compatibles de 30 librerías. Cada proyecto copiaba las mismas 200 líneas.

## La solución

![@SpringBootApplication se divide en @SpringBootConfiguration, @EnableAutoConfiguration y @ComponentScan; spring-boot-starter-web trae spring-webmvc, tomcat-embed, jackson-databind, hibernate-validator y logback](boot-app.es.svg)

```java
@SpringBootApplication
public class OrdersApplication {
    public static void main(String[] args) {
        SpringApplication.run(OrdersApplication.class, args);
    }
}
```

| Pieza | Qué hace |
| --- | --- |
| **Starter** (`spring-boot-starter-web`, `-data-jpa`, `-security`…) | Una dependencia → un conjunto probado de librerías con versiones compatibles |
| **Gestión de dependencias** (parent / BOM) | No escribes versiones; actualizar Boot las actualiza todas juntas |
| **Auto-configuración** | Clases que crean beans por defecto **si** se cumplen ciertas condiciones |
| **Servidor embebido** | Tomcat corre **dentro** de tu jar: `java -jar app.jar` y listo |

## Qué pasa al arrancar

```widget
{ "type": "flow", "src": "startup-flow.json" }
```

## Condiciones: el corazón de la auto-configuración

![Un reporte con cinco auto-configuraciones: DataSource aplicada (driver encontrado), Jackson omitida (definiste tu propio ObjectMapper), Mongo omitida (sin driver), servidor web aplicado, Flyway aplicada](conditions.es.svg)

| Condición | El bean se crea solo si… |
| --- | --- |
| `@ConditionalOnClass` | Una clase está en el classpath (la librería está presente) |
| `@ConditionalOnMissingClass` | Una clase **no** está en el classpath |
| `@ConditionalOnBean` | Ya existe un bean de cierto tipo |
| `@ConditionalOnMissingBean` | **Tú** no has definido un bean de ese tipo → tus beans ganan |
| `@ConditionalOnProperty` | Una propiedad tiene un valor dado (`feature.x.enabled=true`) |
| `@ConditionalOnWebApplication` | La app es una aplicación web |

## Sobrescribir los valores por defecto

De menor a mayor esfuerzo:

```yaml
# 1. Una propiedad: casi todo el comportamiento se puede ajustar
spring:
  jackson:
    default-property-inclusion: non_null
  datasource:
    hikari:
      maximum-pool-size: 20
```

```java
// 2. Un customizer: ajusta el bean de Boot sin reemplazarlo
@Bean
Jackson2ObjectMapperBuilderCustomizer dates() {
    return builder -> builder.featuresToDisable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
}

// 3. Tu propio bean: @ConditionalOnMissingBean hace que el de Boot se retire
@Bean
ObjectMapper objectMapper() { … }
```

```java
// 4. Excluir una auto-configuración por completo
@SpringBootApplication(exclude = DataSourceAutoConfiguration.class)
```

> Prefiere propiedades y customizers. Reemplazar un bean completo también reemplaza todo lo que Boot configuró en él.

## "¿Por qué no está mi bean?"

Arranca con `--debug` (o `debug=true`) y lee el **CONDITIONS EVALUATION REPORT**:

```text
Positive matches:
   DataSourceAutoConfiguration matched:
      - @ConditionalOnClass found required classes 'javax.sql.DataSource' (OnClassCondition)

Negative matches:
   MongoAutoConfiguration:
      Did not match:
         - @ConditionalOnClass did not find required class 'com.mongodb.client.MongoClient'
```

Con Actuator, la misma información está en `/actuator/conditions`.

## Escribir tu propio starter

Presiona **Play** para ver la anatomía de una auto-configuración:

```widget
{ "type": "uml", "src": "starter-uml.json" }
```

Ideal para **librerías internas**: un cliente de auditoría, una configuración común de seguridad o de formato de logs, compartida por muchos servicios, con valores por defecto que cada equipo puede sobrescribir.

## Errores comunes

1. Agregar un starter "por si acaso": `starter-data-jpa` sin base de datos hace que la app **falle al arrancar** (quiere un `DataSource`).
2. Escribir **versiones** de dependencias que Boot ya gestiona (conflictos de versiones).
3. Reemplazar un bean completo cuando bastaba **una propiedad**.
4. Pensar que la auto-configuración es "magia": son solo clases `@Configuration` con `@Conditional`, y `--debug` explica cada decisión.
5. En tu propio starter: olvidar `@ConditionalOnMissingBean`, así los usuarios no pueden sobrescribir tu bean.

## Puntos clave

- `@SpringBootApplication` = configuración + **auto-configuración** + escaneo de componentes.
- Los **starters** traen librerías; la **auto-configuración** las convierte en beans.
- Cada auto-configuración está protegida por **condiciones**: ¿clase presente? ¿propiedad definida? ¿falta el bean?
- **Tus beans ganan**: Boot se retira con `@ConditionalOnMissingBean`.
- Sobrescribe con propiedades → customizers → tu propio bean → exclusión. Depura con `--debug`.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
