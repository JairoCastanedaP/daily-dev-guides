# @Transactional a fondo

> **En una frase:** `@Transactional` hace que un **proxy** abra una transacción antes de tu método y haga **commit** o **rollback** después; para usarlo bien necesitas conocer sus **reglas de rollback**, la **propagación**, el **aislamiento**, y los casos en que el proxy **no puede ver** tu llamada.

## Por qué transacciones

Registrar una orden inserta la orden, sus líneas, reserva inventario y registra el pago. Si el paso 3 falla, los pasos 1 y 2 deben desaparecer. Una transacción vuelve **atómico** el grupo: todo o nada (la "A" de **ACID**).

## Cómo funciona: un proxy

Lo viste en el patrón **Proxy**. El bean inyectado en tu controlador es un proxy:

```text
controlador → [proxy: begin] → tu método → [proxy: commit | rollback] → controlador
```

Así que `@Transactional` **solo funciona** en:
- métodos **públicos** (no `private`, no `final`),
- de un **bean de Spring** (no un objeto que creaste con `new`),
- llamados **desde otro bean** (no `this.metodo()`: la autoinvocación se salta el proxy).

## Reglas de rollback

![Cuatro tarjetas: una RuntimeException hace rollback; una IOException checked hace commit; una excepción atrapada adentro hace commit; rollbackFor = Exception.class hace rollback](rollback-rules.es.svg)

```java
@Transactional                                   // rollback con RuntimeException y Error
@Transactional(rollbackFor = Exception.class)    // también con excepciones checked
@Transactional(noRollbackFor = EmailFailed.class)
```

> **No te tragues las excepciones** en un método transaccional. Si la atrapas, relánzala, o la transacción hace commit de la mitad del trabajo.

## Propagación

¿Qué pasa cuando un método transaccional llama a otro?

![REQUIRED: audit.log se une a TX 1 y se pierde con el rollback. REQUIRES_NEW: TX 1 se suspende, TX 2 hace commit de la fila de auditoría y TX 1 se revierte sola](propagation.es.svg)

| Propagación | Significado | Uso |
| --- | --- | --- |
| `REQUIRED` (por defecto) | Se une a la transacción actual, o inicia una | Casi todo |
| `REQUIRES_NEW` | Suspende la actual e inicia una nueva | Logs de auditoría, registros outbox que deben sobrevivir |
| `MANDATORY` | Falla si no hay transacción | Métodos que deben llamarse dentro de un caso de uso |
| `SUPPORTS` | Se une si hay una; si no, corre sin ella | Raro: ayudantes de lectura |
| `NOT_SUPPORTED` / `NEVER` | Corre sin transacción (o falla si hay una) | Reportes largos, llamadas externas |
| `NESTED` | Savepoint dentro de la transacción actual (solo JDBC) | Rollback parcial de un paso |

Mira los dos proxies en acción:

```widget
{ "type": "flow", "src": "tx-flow.json" }
```

> ⚠ Con `REQUIRED`, si un método interno lanza una excepción y el externo la atrapa, la transacción ya quedó **marcada como rollback-only**: obtendrás `UnexpectedRollbackException` al hacer commit.

## Aislamiento

| Nivel | Lectura sucia | Lectura no repetible | Lectura fantasma |
| --- | --- | --- | --- |
| `READ_UNCOMMITTED` | posible | posible | posible |
| `READ_COMMITTED` (por defecto en PostgreSQL, Oracle) | – | posible | posible |
| `REPEATABLE_READ` (por defecto en MySQL) | – | – | posible* |
| `SERIALIZABLE` | – | – | – |

\* En la práctica la previenen InnoDB de MySQL y la implementación de PostgreSQL.

Más aislamiento = menos anomalías, pero más bloqueos/reintentos. La mayoría de apps dejan el valor por defecto y usan **bloqueo optimista** para actualizaciones concurrentes:

```java
@Entity
class Product {
    @Version private long version;     // UPDATE … WHERE id = ? AND version = ?  → OptimisticLockException si alguien lo cambió
}
```

## Otros atributos

```java
@Transactional(readOnly = true)          // consultas: sin dirty checking ni flush; puede ir a una réplica
@Transactional(timeout = 5)              // segundos: falla en lugar de retener bloqueos para siempre
```

Un patrón común: `@Transactional(readOnly = true)` en la clase y `@Transactional` en los métodos de escritura.

## Mantén las transacciones cortas

```java
@Transactional
public Order place(PlaceOrder cmd) {
    Order order = orders.save(Order.from(cmd));
    events.publishEvent(new OrderPlaced(order.getId()));   // se publica ahora…
    return order;
}

@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
void sendConfirmation(OrderPlaced event) { … }             // …se maneja solo si el commit tuvo éxito
```

- **Nada de llamadas HTTP, correos ni subidas de archivos** dentro de la transacción: retienen conexiones y bloqueos, y **no se pueden revertir**.
- Hazlas **antes** (validaciones, precios) o **después del commit** (eventos, outbox).

## Errores comunes

1. **Autoinvocación**: `this.save()` → sin transacción.
2. `@Transactional` en métodos **privados** o en clases creadas con `new`.
3. **Tragarse excepciones** → commits parciales.
4. Esperar que las excepciones checked hagan rollback.
5. `REQUIRES_NEW` en todas partes: más conexiones, posible agotamiento del pool y deadlocks.
6. Llamadas remotas y correos **dentro** de la transacción.
7. `@Transactional` en los controladores: la unidad de trabajo pertenece al **servicio**.

## Puntos clave

- Un **proxy** hace begin, commit o rollback: solo en métodos **públicos** llamados **desde afuera** del bean.
- Rollback por defecto solo con excepciones **unchecked**; nunca te las tragues.
- **REQUIRED** se une, **REQUIRES_NEW** suspende y hace commit de forma independiente.
- El aislamiento por defecto + bloqueo optimista con **`@Version`** cubre la mayoría de casos.
- `readOnly` para consultas; transacciones **cortas**; efectos secundarios **después del commit**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
