# IoC e inyección de dependencias

> **En una frase:** tus clases **declaran** lo que necesitan (normalmente en el constructor), y el **contenedor de Spring** crea esos objetos (**beans**), los conecta en el orden correcto y gestiona toda su vida.

## El problema

```java
public class OrderController {
    private final OrderService service = new OrderService();   // y OrderService hace new JdbcOrderRepository(), que hace new DataSource(…)
}
```

Cada clase construye sus propias dependencias. La URL de la base de datos queda enterrada tres niveles abajo, no puedes cambiar el proveedor de pagos sin editar código, y probar el controlador implica conectarse a una base de datos real.

## La solución: invertir el control

![Sin IoC cada clase crea la siguiente con new; con IoC el contenedor crea el DataSource, luego el repositorio, el servicio y el controlador, inyectando cada uno en el siguiente](ioc.es.svg)

- **IoC (Inversión de Control):** *tú* ya no controlas la creación de objetos; la controla el **contenedor**.
- **DI (Inyección de Dependencias):** la técnica: las dependencias llegan **desde afuera**, por el constructor.
- **Bean:** cualquier objeto que el contenedor crea y gestiona.

## La estructura

Presiona **Play** para ver cómo se construye el grafo de dependencias:

```widget
{ "type": "uml", "src": "di-uml.json" }
```

## Declarar beans

| Cómo | Dónde | Úsalo para |
| --- | --- | --- |
| `@Component` | En tu clase | Beans genéricos |
| `@Service` | En tu clase | Lógica de negocio (igual que `@Component`, con intención más clara) |
| `@Repository` | En tu clase | Acceso a datos (además traduce excepciones de persistencia) |
| `@RestController` | En tu clase | Endpoints web |
| Método `@Bean` | En una clase `@Configuration` | Objetos de librerías u objetos que necesitan código de configuración |

```java
@Configuration
class AppConfig {

    @Bean
    Clock clock() {                       // una clase que no puedes anotar
        return Clock.systemUTC();
    }

    @Bean
    RestClient ratesClient(RestClient.Builder builder) {   // los parámetros también se inyectan
        return builder.baseUrl("https://rates.example.com").build();
    }
}
```

## Tres formas de inyectar (usa la primera)

```java
// ✅ Inyección por constructor: campos final, explícita, se prueba sin Spring
@Service
class OrderService {
    private final OrderRepository repo;
    private final Clock clock;

    OrderService(OrderRepository repo, Clock clock) {   // un solo constructor: no hace falta @Autowired
        this.repo = repo;
        this.clock = clock;
    }
}

// ⚠ Inyección por campo: dependencias ocultas, sin final, necesita reflexión en las pruebas
@Autowired private OrderRepository repo;

// 🟡 Inyección por setter: solo para dependencias realmente opcionales
@Autowired void setAuditLog(AuditLog log) { … }
```

> Con Lombok, `@RequiredArgsConstructor` escribe el constructor para todos los campos `final`.

## Qué pasa al arrancar

```widget
{ "type": "flow", "src": "container-flow.json" }
```

Como todo se conecta al arrancar, los errores de configuración **fallan rápido**: la app no arranca, en lugar de fallar con la primera petición en producción.

## Más de un candidato

```java
@Component @Primary                      // la opción por defecto
class StripeGateway implements PaymentGateway { … }

@Component("paypal")
class PaypalGateway implements PaymentGateway { … }

@Service
class RefundService {
    RefundService(@Qualifier("paypal") PaymentGateway gateway) { … }   // elección explícita
}

@Service
class PaymentRouter {
    PaymentRouter(List<PaymentGateway> all) { … }                     // o recíbelos todos
}
```

`Map<String, PaymentGateway>` también funciona: las llaves son los nombres de los beans. Es el patrón **Strategy** gratis.

## Scopes: ¿cuántas instancias?

![Singleton: tres llamadores comparten una instancia. Prototype: cada llamador recibe la suya. Request: una instancia por petición HTTP](scopes.es.svg)

| Scope | Instancias | Uso típico |
| --- | --- | --- |
| `singleton` (por defecto) | Una por contenedor | Servicios, repositorios, controladores: casi todo |
| `prototype` | Una nueva cada vez que se inyecta o se pide | Objetos auxiliares con estado (raro) |
| `request` | Una por petición HTTP | Contexto de la petición (apps web) |
| `session` | Una por sesión HTTP | Datos de la sesión del usuario (apps web) |

> **Todos los hilos comparten los singletons.** Nunca guardes datos de la petición o del usuario en sus campos. Los campos deben ser dependencias `final`.

## Ganchos del ciclo de vida

```java
@Component
class RatesCache {
    @PostConstruct void warmUp()   { … }   // después de la inyección, antes de usarse
    @PreDestroy    void flush()    { … }   // cuando se cierra el contexto
}
```

## Errores comunes

1. **Inyección por campo** en todas partes (`@Autowired` en campos privados).
2. Hacer `new` de una clase que debería ser un bean: obtienes un objeto **sin** sus inyecciones y **sin** sus proxies (`@Transactional` no hace nada).
3. **Estado mutable** en un singleton (un campo con el usuario o la petición actual).
4. Clases **fuera del paquete de la clase main**: el escaneo de componentes no las encuentra.
5. **Dependencias circulares** (A necesita a B, B necesita a A): Spring Boot se niega a arrancar. Extrae un tercer bean.
6. Inyectar la clase concreta en lugar de la interfaz cuando hay varias implementaciones.

## Puntos clave

- **IoC**: el contenedor crea y conecta los objetos; **DI**: reciben sus dependencias desde afuera.
- Usa **inyección por constructor** con campos `final`; un solo constructor no necesita `@Autowired`.
- `@Component`/`@Service` para tus clases; `@Bean` para objetos de librerías o configuración propia.
- Varios candidatos → `@Primary`, `@Qualifier`, o inyecta un `List`/`Map`.
- El scope por defecto es **singleton**: mantén los beans **sin estado**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
