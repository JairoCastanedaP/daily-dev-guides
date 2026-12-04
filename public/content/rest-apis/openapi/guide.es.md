# OpenAPI y Swagger

> **En una frase:** **OpenAPI** es el contrato estándar que describe tu API HTTP; con **springdoc** se genera a partir de tu código Spring, se muestra en **Swagger UI**, y se usa para generar clientes y detectar cambios incompatibles.

## El problema

La documentación de la API escrita a mano (una wiki, un archivo Word, un PDF) está **desactualizada al día siguiente** de escribirse. El front end copia los DTOs a mano, adivina los formatos de error, y descubre tus cambios en producción.

## La solución

Describe la API en un **contrato legible por máquinas**, y genéralo **a partir del código**, para que no se desvíe:

![Código del controlador a la izquierda; springdoc genera la spec; Swagger UI a la derecha lista cada endpoint y permite probar uno](openapi.es.svg)

| Término | Qué es |
| --- | --- |
| **OpenAPI** | La **especificación**: un documento JSON/YAML que describe rutas, métodos, parámetros, esquemas, respuestas y seguridad (versión 3.x) |
| **Swagger** | Una familia de **herramientas** a su alrededor: Swagger UI (documentación interactiva), Swagger Editor, Codegen |
| **springdoc-openapi** | La librería que **genera** el documento OpenAPI a partir de una app Spring Boot 3 |

> La especificación se llamaba "Swagger" hasta la versión 2. Desde la versión 3 es **OpenAPI**, y "Swagger" son las herramientas.

## Configuración: una dependencia

```xml
<dependency>
    <groupId>org.springdoc</groupId>
    <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
    <version>2.8.x</version>
</dependency>
```

Arranca la app y abre:

- `http://localhost:8080/v3/api-docs` → el documento OpenAPI (JSON; `/v3/api-docs.yaml` para YAML)
- `http://localhost:8080/swagger-ui.html` → la UI interactiva

springdoc ya conoce tus mappings, parámetros, records (nombres y tipos de campos) e incluso tus reglas de **Bean Validation** (`@NotBlank` → `required`, `@Max(100)` → `maximum: 100`).

## Míralo en acción

```widget
{ "type": "http", "src": "openapi-http.json" }
```

## Del código a todo lo demás

```widget
{ "type": "flow", "src": "openapi-flow.json" }
```

## Hacer que la documentación sea excelente

La spec generada es correcta; unas pocas anotaciones la vuelven **útil**:

```java
@Tag(name = "orders", description = "Create and manage customer orders")
@RestController
@RequestMapping("/api/orders")
public class OrderController {

    @Operation(summary = "Get an order by id",
               description = "Returns the order with its items and current status.")
    @ApiResponse(responseCode = "200", description = "The order")
    @ApiResponse(responseCode = "404", description = "Order not found",
                 content = @Content(schema = @Schema(implementation = ProblemDetail.class)))
    @GetMapping("/{id}")
    public OrderDto get(@Parameter(description = "Order id", example = "42") @PathVariable long id) { … }
}

public record CreateOrderRequest(
        @Schema(description = "Customer placing the order", example = "7") @NotNull Long customerId,
        @Schema(example = "ana@mail.com") @Email String email) { }
```

```java
@Configuration
@OpenAPIDefinition(info = @Info(title = "Orders API", version = "1.4.0",
                                contact = @Contact(name = "Orders team", email = "orders@shop.com")))
@SecurityScheme(name = "bearerAuth", type = SecuritySchemeType.HTTP, scheme = "bearer", bearerFormat = "JWT")
class OpenApiConfig { }

// En un controlador o método: muestra el botón 'Authorize' en Swagger UI
@SecurityRequirement(name = "bearerAuth")
```

| Anotación | Documenta |
| --- | --- |
| `@Tag` | Un grupo de endpoints |
| `@Operation` | Un endpoint: resumen, descripción |
| `@Parameter` | Un parámetro de ruta/query/encabezado |
| `@ApiResponse` | Un posible código de estado y su cuerpo |
| `@Schema` | Un DTO o campo: descripción, ejemplo, formato |
| `@SecurityScheme` / `@SecurityRequirement` | Cómo autenticarse |
| `@Hidden` | Excluir un endpoint de la documentación |

## Code-first vs. contract-first

| | Code-first (springdoc) | Contract-first (openapi-generator) |
| --- | --- | --- |
| Escribes primero | Los controladores Java | El `openapi.yaml` |
| El otro lado | Spec generada desde el código | Interfaces/DTOs del servidor generados desde la spec |
| Pros | Rápido, sin duplicación, siempre sincronizado | Acuerdo antes de programar; front y back trabajan en paralelo |
| Contras | El contrato aparece después del código | Código generado que mantener; configurar herramientas |
| Ideal para | APIs internas, equipos pequeños | APIs públicas/de socios, muchos consumidores |

## Usar el contrato

- **Generar clientes:** `openapi-generator` crea clientes tipados (TypeScript, Java, Kotlin…). El front end deja de escribir DTOs a mano.
- **Importar en Postman/Insomnia** para tener una colección lista.
- **Chequeos del contrato en CI:** compara la spec nueva con la publicada (`openapi-diff`, `oasdiff`) y **haz fallar el build ante cambios incompatibles**.
- **Servidores mock** (Prism) desde la spec, para que el front end empiece antes de que el backend esté listo.

## En producción

```yaml
# application-prod.yml
springdoc:
  swagger-ui:
    enabled: false        # o protégela con Spring Security
  api-docs:
    enabled: false        # a menos que los socios la necesiten
```

Swagger UI expone toda la superficie de tu API. Mantenla en dev/staging, o detrás de autenticación.

## Errores comunes

1. Usar **springfox** (abandonado; no soporta Spring Boot 3).
2. Dejar Swagger UI abierta a internet en producción.
3. No documentar las **respuestas de error** (los clientes solo ven el camino feliz).
4. Nombres de DTO genéricos (`Request`, `Response`) que chocan en la lista de esquemas.
5. Devolver `Map<String, Object>` o `ResponseEntity<?>`: la spec no los puede describir.

## Puntos clave

- **OpenAPI** = el contrato; **Swagger UI** = el visor interactivo; **springdoc** = el generador para Spring.
- Una dependencia te da `/v3/api-docs` y `/swagger-ui.html`.
- Agrega `@Operation`, `@ApiResponse`, ejemplos con `@Schema` y seguridad para una documentación **útil**.
- Usa la spec para **generar clientes**, **simular servidores** y **bloquear cambios incompatibles** en CI.
- Desactiva o protege la UI en **producción**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
