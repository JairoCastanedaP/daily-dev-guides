# Testing Spring Apps

> **In one sentence:** write **many fast unit tests** without Spring, test each layer with a **slice** (`@WebMvcTest`, `@DataJpaTest`), use **Testcontainers** for a real database, and keep a **few `@SpringBootTest`** end-to-end tests for the critical flows.

## The problem

If every test is a `@SpringBootTest` with an H2 database, the suite takes 20 minutes, people stop running it, and H2 still lets bugs through that only PostgreSQL would show.

## Choose the right size

![A grid showing what each test loads: a unit test only the service with mocks, @WebMvcTest the controller with a mocked service, @DataJpaTest the repository and a real database, @SpringBootTest everything; from 5 ms to 10 s](test-slices.svg)

| Test | Loads | Use it for |
| --- | --- | --- |
| **Unit** (JUnit 5 + AssertJ + Mockito) | Nothing from Spring | Domain logic, services, mappers: **most tests** |
| `@WebMvcTest` | MVC: controllers, advice, filters, JSON, validation | HTTP contract: status, JSON, errors |
| `@DataJpaTest` | JPA: repositories, `EntityManager`, Flyway | Queries, mappings, constraints |
| `@JsonTest`, `@RestClientTest` | Jackson / HTTP clients | Serialization, external API clients |
| `@SpringBootTest` | Everything | A few end-to-end flows |

## 1. Unit tests: no Spring at all

```java
class OrderServiceTest {
    OrderRepository repo = mock(OrderRepository.class);
    PaymentGateway payments = mock(PaymentGateway.class);
    OrderService service = new OrderService(repo, payments);       // constructor injection pays off

    @Test
    void rejectsAnOrderWithoutLines() {
        assertThatThrownBy(() -> service.place(new PlaceOrder(7L, List.of())))
                .isInstanceOf(EmptyOrderException.class);
        verifyNoInteractions(payments);
    }
}
```

## 2. The web layer: @WebMvcTest

```java
@WebMvcTest(OrderController.class)
class OrderControllerTest {
    @Autowired MockMvc mvc;
    @MockitoBean OrderService service;          // replaces the bean with a Mockito mock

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

Step through what happens inside:

```widget
{ "type": "flow", "src": "webmvc-flow.json" }
```

## 3. Repositories: @DataJpaTest + Testcontainers

![Six steps: tests start, Docker starts postgres:16, @ServiceConnection sets the URL, Flyway runs migrations, tests run against real PostgreSQL, the container is removed](testcontainers.svg)

```java
@DataJpaTest
@AutoConfigureTestDatabase(replace = Replace.NONE)     // don't swap in H2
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

Each `@DataJpaTest` runs in a transaction that is **rolled back** after the test: clean state every time.

## 4. A few end-to-end tests

```java
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfig.class)                  // shared @ServiceConnection containers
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

> **Context caching:** Spring reuses a test context when the configuration is identical. Every different `@MockitoBean` set or property creates a **new** context. Use a shared base class or `@Import` to keep the suite fast.

## Common mistakes

1. `@SpringBootTest` for **everything**: slow suites nobody runs.
2. **H2** instead of the real database: native SQL, JSON columns and migrations differ.
3. **Mocking everything**, even simple value objects: tests that check the mocks, not the behavior.
4. Tests that depend on **each other** or on execution order (shared data, static state).
5. `Thread.sleep` for async code: use Awaitility.
6. Testing private methods or implementation details instead of behavior.

## Key takeaways

- A **pyramid**: many unit tests, some slices, few end-to-end tests.
- Constructor injection → services testable with `new` and **no Spring**.
- `@WebMvcTest` + **MockMvc** + `@MockitoBean` for the HTTP contract.
- `@DataJpaTest` + **Testcontainers** + `@ServiceConnection` for a real database.
- Keep test configuration consistent so Spring can **reuse contexts**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
