# Fundamentos de HTTP

> **En una frase:** HTTP es un **protocolo de petición–respuesta sin estado**: el cliente envía un método, una ruta, encabezados y quizás un cuerpo; el servidor responde con un código de estado, encabezados y quizás un cuerpo.

Toda API REST es "solo" HTTP bien usado. Antes de aprender las anotaciones de Spring, necesitas manejar con fluidez el idioma que hablan: **métodos, códigos de estado y encabezados**.

## La anatomía de un mensaje

Una petición y una respuesta tienen las mismas cuatro partes. Solo cambia la primera línea:

![Anatomía de una petición y una respuesta HTTP: línea de inicio, encabezados, línea en blanco y cuerpo](anatomy.es.svg)

1. **Línea de inicio** — petición: `MÉTODO /ruta HTTP/1.1`; respuesta: `HTTP/1.1 ESTADO Texto`.
2. **Encabezados** — pares `Nombre: valor` con metadatos (formato, autenticación, caché…).
3. **Una línea en blanco** — marca el fin de los encabezados.
4. **Cuerpo** — opcional: los datos (JSON, un archivo, un formulario…).

## Míralo en acción

Elige una pestaña y presiona **Reproducir**. El sobre viaja al servidor con la petición y regresa con la respuesta, mientras se resalta cada línea importante:

```widget
{ "type": "http", "src": "methods-http.json" }
```

## Los métodos

| Método | Significado | Seguro | Idempotente | Cuerpo | Éxito típico |
| --- | --- | --- | --- | --- | --- |
| **GET** | Leer un recurso | ✅ | ✅ | ❌ | `200 OK` |
| **POST** | Crear (o ejecutar una acción) | ❌ | ❌ | ✅ | `201 Created` + `Location` |
| **PUT** | Reemplazar todo el recurso | ❌ | ✅ | ✅ | `200 OK` / `204` |
| **PATCH** | Cambiar algunos campos | ❌ | ⚠️ depende | ✅ | `200 OK` |
| **DELETE** | Eliminar | ❌ | ✅ | ❌ | `204 No Content` |
| HEAD | Como GET, solo encabezados | ✅ | ✅ | ❌ | `200 OK` |
| OPTIONS | Qué métodos se permiten (preflight de CORS) | ✅ | ✅ | ❌ | `204` |

- **Seguro:** no cambia el estado del servidor. Navegadores, crawlers y cachés pueden llamarlo libremente.
- **Idempotente:** hacerlo **una o diez veces deja el servidor en el mismo estado**. Se trata del **estado**, no de la respuesta: un segundo `DELETE` puede devolver `404`, pero el pedido sigue sin existir.

> **Por qué importa la idempotencia:** las redes fallan. Una app móvil que no recibe respuesta **reintenta**. Reintentar un `PUT` o un `DELETE` no hace daño; reintentar un `POST` puede **cobrarle dos veces a un cliente**. Por eso las APIs de pago aceptan un encabezado `Idempotency-Key`.

## Los códigos de estado

![Familias de códigos de estado: 1xx informativo, 2xx éxito, 3xx redirección, 4xx error del cliente, 5xx error del servidor](status-codes.es.svg)

Los que usarás todos los días:

| Código | Cuándo |
| --- | --- |
| `200 OK` | Lectura o actualización exitosa que devuelve datos |
| `201 Created` | Un POST creó algo; incluye `Location` |
| `204 No Content` | Éxito sin nada que devolver (DELETE, algunos PUT) |
| `304 Not Modified` | La copia en caché del cliente sigue vigente (ETag) |
| `400 Bad Request` | Petición mal formada o datos inválidos |
| `401 Unauthorized` | No autenticado: token faltante o inválido |
| `403 Forbidden` | Autenticado, pero sin permiso |
| `404 Not Found` | El recurso no existe |
| `409 Conflict` | La petición choca con el estado actual (duplicado, versión distinta) |
| `422 Unprocessable Content` | Bien formada, pero rompe reglas de negocio |
| `429 Too Many Requests` | Se superó el límite de frecuencia |
| `500 Internal Server Error` | Un bug inesperado en el servidor |
| `503 Service Unavailable` | Sobrecargado o en mantenimiento; intenta más tarde |

> **Nunca** devuelvas `200 OK` con `{ "error": "not found" }` en el cuerpo. Los clientes, los gateways, el monitoreo y los reintentos dependen del código de estado.

## Los encabezados que debes conocer

| Encabezado | Dirección | Propósito |
| --- | --- | --- |
| `Content-Type` | ambas | Formato del cuerpo que **se envía** (`application/json`) |
| `Accept` | petición | Formato que el cliente **quiere recibir** |
| `Authorization` | petición | Credenciales: `Bearer <token>` |
| `Location` | respuesta | URL del recurso recién creado |
| `Cache-Control` | respuesta | Cuánto tiempo se puede reutilizar la respuesta |
| `ETag` / `If-None-Match` | ambas | Versionado para caché (`304`) y concurrencia (`If-Match` → `412`) |
| `Idempotency-Key` | petición | Hacer seguros los reintentos de `POST` |
| `X-Request-Id` / `traceparent` | ambas | Seguir una petición entre servicios en los logs |

## Qué pasa detrás de una llamada

```widget
{ "type": "flow", "src": "request-journey.json" }
```

**Sin estado** significa que el servidor no te recuerda entre peticiones: cada petición lleva todo lo necesario (el token, el idioma…). Eso es lo que permite poner 10 servidores detrás de un balanceador.

## HTTP en Spring (adelanto)

```java
@PostMapping("/api/orders")
public ResponseEntity<OrderDto> create(@RequestBody CreateOrderRequest request) {
    OrderDto created = orders.create(request);
    URI location = URI.create("/api/orders/" + created.id());
    return ResponseEntity.created(location).body(created);       // 201 + Location + cuerpo
}

@DeleteMapping("/api/orders/{id}")
@ResponseStatus(HttpStatus.NO_CONTENT)                            // 204
public void delete(@PathVariable long id) {
    orders.delete(id);
}
```

Verás cada anotación en detalle en **Spring Web Annotations**.

## HTTP/1.1, HTTP/2 y HTTP/3

| Versión | Idea clave |
| --- | --- |
| HTTP/1.1 | Mensajes de texto, una petición a la vez por conexión (keep-alive la reutiliza) |
| HTTP/2 | Tramas binarias, **muchas peticiones en paralelo** por una conexión, encabezados comprimidos |
| HTTP/3 | Las ideas de HTTP/2 sobre **QUIC** (UDP): conexiones más rápidas en redes móviles malas |

Los métodos, códigos de estado y encabezados son **los mismos** en todas.

## Errores comunes

1. Usar `POST` para todo (`POST /getOrder`).
2. `200 OK` con un error en el cuerpo.
3. Confundir `401` y `403`.
4. Usar `PUT` para actualizaciones parciales (y borrar los campos que no enviaste).
5. Reintentar peticiones no idempotentes sin una llave de idempotencia.
6. Olvidar `Content-Type: application/json` y recibir `415 Unsupported Media Type`.

## Puntos clave

- Un mensaje = **línea de inicio + encabezados + línea en blanco + cuerpo**.
- **GET** lee, **POST** crea, **PUT** reemplaza, **PATCH** modifica, **DELETE** elimina.
- **Seguro** = solo lectura; **idempotente** = mismo estado final si se repite.
- Primer dígito del estado: **2 éxito · 3 redirección · 4 culpa del cliente · 5 culpa del servidor**.
- HTTP **no tiene estado**: cada petición lleva su propio contexto.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
