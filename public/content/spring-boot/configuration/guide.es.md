# Configuración y profiles

> **En una frase:** construye el jar **una vez** y cambia su comportamiento por entorno con **configuración externa**: `application.yml` para los valores por defecto, **profiles** para las diferencias entre entornos, **variables de entorno** para los secretos, todo vinculado a records `@ConfigurationProperties` **tipados y validados**.

## El problema

```java
private static final String RATES_URL = "https://rates.io";   // ¿y en staging? ¿y en tu portátil?
private static final String API_KEY = "sk_live_9f…";          // 😱 en Git
```

Los valores escritos en el código implican un build nuevo por entorno, y secretos en el repositorio para siempre.

## application.yml

```yaml
server:
  port: 8080

spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/orders
    username: orders
    password: ${DB_PASSWORD}          # marcador: se lee del entorno

app:
  rates:
    base-url: https://rates.io
    timeout: 2s                       # se convierte en un Duration
```

`.properties` también funciona (`app.rates.timeout=2s`). YAML es más fácil de leer para valores anidados.

## ¿Quién gana? Precedencia

La misma llave puede estar definida en muchos lugares. Spring Boot las combina en un orden fijo, y **gana la fuente más alta**:

![Cuatro capas apiladas: application.yml con 8080, application-prod.yml con 8443, la variable de entorno SERVER_PORT=9000 y un argumento de línea de comandos sin definir; el resultado es 9000](precedence.es.svg)

Orden simplificado (la más alta primero):

1. Argumentos de línea de comandos: `--server.port=9090`
2. Variables de entorno: `SERVER_PORT=9000`
3. Archivos de profile **fuera** del jar, luego los de dentro: `application-prod.yml`
4. `application.yml` fuera del jar, luego dentro
5. Valores por defecto en el código

> Por eso operaciones puede cambiar un valor **sin un build nuevo**, y por eso "cambié el archivo pero no pasó nada" normalmente significa que una variable de entorno lo está sobrescribiendo.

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
SPRING_PROFILES_ACTIVE=prod java -jar orders.jar      # o --spring.profiles.active=prod
```

```java
@Bean @Profile("dev")
EmailSender consoleSender() { return new ConsoleEmailSender(); }   // imprime los correos en dev

@Bean @Profile("prod")
EmailSender smtpSender(MailProperties props) { … }                 // los envía de verdad en prod
```

Mira qué pasa cuando la app arranca con el profile `prod`:

```widget
{ "type": "flow", "src": "profiles-flow.json" }
```

## @ConfigurationProperties: configuración tipada

![application.yml y una variable de entorno fluyen hacia un record RatesProperties validado con baseUrl, timeout y apiKey](binding.es.svg)

```java
@ConfigurationProperties("app.rates")
@Validated
public record RatesProperties(
        @NotNull URI baseUrl,
        @DefaultValue("2s") Duration timeout,
        @NotBlank String apiKey) { }

@SpringBootApplication
@ConfigurationPropertiesScan                      // registra cada record @ConfigurationProperties
public class OrdersApplication { … }

@Component
class RatesClient {
    RatesClient(RatesProperties props) { … }      // se inyecta como cualquier bean
}
```

| | `@Value("${app.rates.timeout}")` | `@ConfigurationProperties` |
| --- | --- | --- |
| Agrupación | Un valor a la vez | Un bloque completo en un record |
| Tipos | Conversión básica | `Duration`, `DataSize`, `URI`, listas, mapas, records anidados |
| Validación | No | `@Validated` + Bean Validation → **falla al arrancar** |
| Soporte del IDE | No | Autocompletado (con el configuration processor) |
| Ideal para | Valores sueltos | Todo lo demás ✅ |

**Relaxed binding:** `app.rates.base-url`, `app.rates.baseUrl` y la variable de entorno `APP_RATES_BASEURL` se vinculan al mismo campo.

## Secretos

- **Nunca** subas contraseñas, tokens ni llaves de API, ni siquiera en `application-prod.yml`.
- Referéncialos: `password: ${DB_PASSWORD}`. El valor viene de una variable de entorno, un Secret de Kubernetes o un gestor de secretos (Vault, AWS Secrets Manager, Azure Key Vault).
- Si un secreto llega a Git, **rótalo**: borrar la línea no lo elimina del historial.
- Ajustes personales: `application-local.yml` en `.gitignore`, y arranca con el profile `local`.

## ¿De dónde viene este valor?

Con Actuator, `/actuator/env` muestra cada fuente de propiedades y cuál provee cada llave (con los secretos enmascarados). `/actuator/configprops` muestra tus `@ConfigurationProperties` vinculados.

## Errores comunes

1. **Secretos en el repositorio.**
2. Un **build** distinto por entorno en lugar de un jar + configuración.
3. Chequeos `if (profile == "prod")` dentro de la lógica de negocio: depende de **valores o beans**, no del nombre del entorno.
4. Decenas de campos `@Value` en lugar de un record `@ConfigurationProperties`.
5. Sin validación: una URL faltante se vuelve un `NullPointerException` en la primera petición.
6. Demasiados profiles (`prod-eu-v2-test`): mantén pocos y pon las diferencias en variables.

## Puntos clave

- **Un jar, muchos entornos**: solo cambia la configuración.
- Ganan las fuentes más altas: **línea de comandos > entorno > archivos de profile > application.yml**.
- Los **profiles** guardan las diferencias entre entornos; `@Profile` activa o desactiva beans.
- Agrupa los ajustes en **records `@ConfigurationProperties`** y valídalos: **falla rápido**.
- Los secretos vienen del **entorno o de un gestor de secretos**, nunca de Git.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
