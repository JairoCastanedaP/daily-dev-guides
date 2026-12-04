# Pruebas en Spring

> **En una frase:** escribe **muchas pruebas unitarias rápidas** sin Spring, prueba cada capa con un **slice** (`@WebMvcTest`, `@DataJpaTest`), usa **Testcontainers** para tener una base de datos real, y mantén **unas pocas `@SpringBootTest`** de extremo a extremo para los flujos críticos.

## El problema

Si cada prueba es un `@SpringBootTest` con una base de datos H2, la suite tarda 20 minutos, la gente deja de correrla, y H2 igual deja pasar bugs que solo PostgreSQL mostraría.

## Elige el tamaño correcto

![Una cuadrícula que muestra qué carga cada prueba: una unitaria solo el servicio con mocks, @WebMvcTest el controlador con el servicio simulado, @DataJpaTest el repositorio y una base de datos real, @SpringBootTest todo; de 5 ms a 10 s](test-slices.es.svg)

| Prueba | Carga | Úsala para |
| --- | --- | --- |
| **Unitaria** (JUnit 5 + AssertJ + Mockito) | Nada de Spring | Lógica de dominio, servicios, mappers: **la mayoría de las pruebas** |
| `@WebMvcTest` | MVC: controladores, advice, filtros, JSON, validación | Contrato HTTP: status, JSON, errores |
| `@DataJpaTest` | JPA: repositorios, `EntityManager`, Flyway | Consultas, mapeos, restricciones |
| `@JsonTest`, `@RestClientTest` | Jackson / clientes HTTP | Serialización, clientes de APIs externas |
| `@SpringBootTest` | Todo | Unos pocos flujos de extremo a extremo |

## 1. Pruebas unitarias: nada de Spring

```java
class OrderServiceTest {
    OrderRepository repo = mock(OrderRepository.class);
    PaymentGateway payments = mock(PaymentGateway.class);
    OrderService service = new OrderService(repo, payments);       // la inyección por constructor da frutos

    @Test
    void rejectsAnOrderWithoutLines() {
        assertThatThrownBy(() -> service.place(new PlaceOrder(7L, List.of())))
                .isInstanceOf(EmptyOrderException.class);
        verifyNoInteractions(payments);
    }
}
```

## 2. La capa web: @WebMvcTest

```java
@WebMvcTest(OrderController.class)
class OrderControllerTest {
    @Autowired MockMvc mvc;
    @MockitoBean OrderService service;          // reemplaza el bean con un mock de Mockito

    @Test
    void createsAnOrder() throws Exception {
        given(service.place(any())).willReturn(new OrderDto(42L, "PENDING"));

        mvc.perform(post("/api/orders").contentType(APPLICATION_JSON)
                        .content("""
                            { "customerId": 7, "items": [ { "sku": "A-1", "qty": 2 } ] }"""))
           .andExpect(status().isCreated())
           .andExpect(header().string("Location", endsWith("/api/orders/42")))
           .andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    void rejectsInvalidInput() throws Exception {
        mvc.perform(post("/api/orders").contentType(APPLICATION_JSON).content("{}"))
           .andExpect(status().isBadRequest())
           .andExpect(jsonPath("$.errors.customerId").exists());
    }
}
```

Recorre paso a paso lo que pasa por dentro:

```widget
{ "type": "flow", "src": "webmvc-flow.json" }
```

## 3. Repositorios: @DataJpaTest + Testcontainers

![Seis pasos: inician las pruebas, Docker arranca postgres:16, @ServiceConnection pone la URL, Flyway corre las migraciones, las pruebas corren contra PostgreSQL real, el contenedor se elimina](testcontainers.es.svg)

```java
@DataJpaTest
@AutoConfigureTestDatabase(replace = Replace.NONE)     // no cambiar por H2
@Testcontainers
class OrderRepositoryTest {

    @Container @ServiceConnection
    static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired OrderRepository repo;

    @Test
    void findsPaidOrdersOfACustomer() {
        repo.save(anOrder(7L, PAID));
        repo.save(anOrder(7L, PENDING));
        assertThat(repo.findByCustomerIdAndStatus(7L, PAID)).hasSize(1);
    }
}
```

Cada `@DataJpaTest` corre en una transacción que se **revierte** después de la prueba: estado limpio cada vez.

## 4. Unas pocas pruebas de extremo a extremo

```java
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfig.class)                  // contenedores @ServiceConnection compartidos
class PlaceOrderFlowTest {
    @Autowired TestRestTemplate http;

    @Test
    void placesAndReadsAnOrder() {
        var created = http.postForEntity("/api/orders", aValidRequest(), OrderDto.class);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(http.getForObject(created.getHeaders().getLocation(), OrderDto.class).status())
                .isEqualTo("PENDING");
    }
}
```

> **Caché de contextos:** Spring reutiliza un contexto de pruebas cuando la configuración es idéntica. Cada conjunto distinto de `@MockitoBean` o de propiedades crea un contexto **nuevo**. Usa una clase base compartida o `@Import` para mantener rápida la suite.

## Errores comunes

1. `@SpringBootTest` para **todo**: suites lentas que nadie corre.
2. **H2** en lugar de la base de datos real: el SQL nativo, las columnas JSON y las migraciones son distintas.
3. **Simular todo**, incluso objetos de valor simples: pruebas que verifican los mocks, no el comportamiento.
4. Pruebas que dependen **unas de otras** o del orden de ejecución (datos compartidos, estado estático).
5. `Thread.sleep` para código asíncrono: usa Awaitility.
6. Probar métodos privados o detalles de implementación en lugar de comportamiento.

## Puntos clave

- Una **pirámide**: muchas pruebas unitarias, algunos slices, pocas de extremo a extremo.
- Inyección por constructor → servicios que se prueban con `new` y **sin Spring**.
- `@WebMvcTest` + **MockMvc** + `@MockitoBean` para el contrato HTTP.
- `@DataJpaTest` + **Testcontainers** + `@ServiceConnection` para una base de datos real.
- Mantén consistente la configuración de pruebas para que Spring pueda **reutilizar contextos**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
