# API de fecha y hora

> **En una frase:** el paquete `java.time` te da tipos **inmutables** para cada pregunta que puedes hacer sobre el tiempo (**LocalDate** para una fecha, **LocalTime** para una hora, **ZonedDateTime** para un momento en un lugar, **Instant** para un punto en la línea de tiempo UTC), además de **Period** y **Duration** para cantidades de tiempo y **DateTimeFormatter** para texto.

**Cobertura OCP 1Z0-830:** `LocalDate`, `LocalTime`, `LocalDateTime`, `ZonedDateTime`, `Instant`, `ZoneId`/`ZoneOffset`, `Period`, `Duration`, `ChronoUnit`, horario de verano, formatear y parsear con `DateTimeFormatter`.

## 1. ¿Por qué una API nueva?

Los viejos `java.util.Date` y `Calendar` eran mutables, no eran seguros entre hilos, tenían meses de **0 a 11** y mezclaban fechas, horas y zonas en una clase confusa. Desde Java 8, usa **`java.time`**: tipos claros, meses de **1 a 12**, y **todos los objetos son inmutables**.

## 2. Los tipos

![LocalDate guarda una fecha, LocalTime una hora, LocalDateTime ambas, ZonedDateTime agrega una zona y un offset, e Instant es un punto en la línea de tiempo UTC](types.es.svg)

```java
LocalDate birthday = LocalDate.of(1995, Month.MAY, 20);      // o (1995, 5, 20)
LocalTime opening = LocalTime.of(9, 0);
LocalDateTime party = LocalDateTime.of(birthday, opening);
ZonedDateTime meeting = ZonedDateTime.of(party, ZoneId.of("America/Bogota"));
Instant now = Instant.now();                                 // para logs, bases de datos, eventos

LocalDate.now(); LocalDate.parse("2026-12-04");              // formato ISO por defecto
LocalDate.of(2026, 2, 30);                                   // 💥 DateTimeException (se valida)
```

| Tipo | Contiene | Úsalo para |
| --- | --- | --- |
| `LocalDate` | Fecha | Cumpleaños, fechas de vencimiento, festivos |
| `LocalTime` | Hora | Horarios de apertura, alarmas |
| `LocalDateTime` | Fecha + hora, **sin zona** | Un evento local cuando la zona es obvia |
| `ZonedDateTime` | Fecha + hora + zona (+ offset) | Una reunión en un lugar real; aritmética que respeta el horario de verano |
| `OffsetDateTime` | Fecha + hora + offset fijo | APIs, bases de datos con offsets |
| `Instant` | Segundos/nanos desde 1970-01-01T00:00Z | **Guardar** momentos: pagos, logs, eventos |

## 3. Inmutables: los métodos devuelven objetos nuevos

```java
LocalDate date = LocalDate.of(2026, 1, 31);
date.plusDays(1);                       // ⚠ resultado ignorado: date sigue siendo 2026-01-31
date = date.plusDays(1);                // ✅ 2026-02-01

LocalDate.of(2026, 1, 31).plusMonths(1);   // 2026-02-28 (ajustado a un día válido)
date.withDayOfMonth(1);                 // primer día del mes
date.getDayOfWeek();                    // DayOfWeek.SUNDAY
date.isBefore(other); date.isAfter(other); date.isLeapYear();
```

## 4. Period y Duration

![Empezando a las 12:00 en Nueva York el día antes de que se adelante el reloj, plus(Period.ofDays(1)) da las 12:00 tras solo 23 horas, mientras que plus(Duration.ofHours(24)) da las 13:00](period-duration.es.svg)

```java
Period warranty = Period.of(1, 6, 0);           // P1Y6M  (años, meses, días)
Period.between(start, end);                     // entre dos LocalDate
Duration call = Duration.ofMinutes(90);         // PT1H30M
Duration.between(startTime, endTime);           // entre horas/instantes
ChronoUnit.DAYS.between(start, end);            // un long simple
```

| | `Period` | `Duration` |
| --- | --- | --- |
| Unidades | Años, meses, días | Horas, minutos, segundos, nanos (días = exactamente 24 h) |
| Funciona con | `LocalDate`, `LocalDateTime`, `ZonedDateTime` | `LocalTime`, `LocalDateTime`, `ZonedDateTime`, `Instant` |
| `toString()` | `P1Y6M` | `PT1H30M` |
| Sobre `LocalTime` / `LocalDate` | ❌ Period sobre una hora | ❌ Duration sobre una fecha: `UnsupportedTemporalTypeException` |

> ⚠ `Period.ofYears(1).ofMonths(2)` es **`P2M`**: los métodos `of…` son estáticos, así que encadenarlos solo conserva la última llamada. Usa `Period.of(1, 2, 0)`.

## 5. Zonas y horario de verano

```widget
{ "type": "flow", "src": "zones-flow.json" }
```

```java
ZoneId bogota = ZoneId.of("America/Bogota");
ZonedDateTime ny = ZonedDateTime.of(LocalDateTime.of(2026, 3, 10, 9, 0), ZoneId.of("America/New_York"));
ny.withZoneSameInstant(bogota);       // 08:00 en Bogotá: el mismo momento
ny.toInstant();                       // 2026-03-10T13:00:00Z
```

**Reglas del horario de verano:**
- **Se adelanta el reloj** (un hueco): una hora local que no existe (02:30 del 2026-03-08 en Nueva York) se mueve **hacia adelante** lo que dura el hueco → 03:30.
- **Se atrasa el reloj** (una superposición): una hora local que ocurre dos veces conserva por defecto el offset **anterior**.
- `plusDays(1)` conserva la hora de reloj; `plusHours(24)` suma horas exactas.

## 6. Formatear y parsear

![El patrón dd/MM/yyyy HH:mm mapeado letra por letra a 04/12/2026 14:30, con trampas: MM vs mm, HH vs hh, yyyy vs YYYY y texto literal entre comillas](format.es.svg)

```java
DateTimeFormatter f = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
String text = LocalDateTime.of(2026, 12, 4, 14, 30).format(f);   // "04/12/2026 14:30"
LocalDateTime parsed = LocalDateTime.parse("04/12/2026 14:30", f);

DateTimeFormatter.ISO_LOCAL_DATE;                                // 2026-12-04
DateTimeFormatter.ofPattern("EEEE d 'de' MMMM", Locale.of("es"));    // viernes 4 de diciembre
LocalDate.now().format(DateTimeFormatter.ofPattern("HH:mm"));    // 💥 una fecha no tiene horas
```

| Letra | Significado | Ejemplo |
| --- | --- | --- |
| `y` | Año | `yyyy` → 2026, `yy` → 26 |
| `M` | Mes | `M` → 3, `MM` → 03, `MMM` → mar, `MMMM` → marzo |
| `d` | Día del mes | `dd` → 04 |
| `E` | Día de la semana | `EEE` → vie, `EEEE` → viernes |
| `H` / `h` | Hora 0-23 / 1-12 | `HH` → 14, `hh` → 02 |
| `m` | **Minutos** | `mm` → 30 |
| `s` | Segundos | `ss` → 05 |
| `a` | AM/PM | `p. m.` |
| `'texto'` | Texto literal | `'de'` |

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| `date.plusDays(1);` sin asignar | Sin efecto: inmutable |
| `LocalDate.of(2026, 2, 30)` | `DateTimeException` en ejecución |
| Meses | 1-12 (`Month.JANUARY` = 1); `DayOfWeek` empieza el lunes |
| `Period.ofYears(1).ofMonths(2)` | `P2M` (métodos estáticos) |
| `LocalDate.plus(Duration…)` / `plusHours` en una fecha | `UnsupportedTemporalTypeException` / no existe |
| toString de `Duration.ofDays(1)` | `PT24H` |
| Patrón `mm` vs `MM` | Minutos vs mes |
| Formatear una fecha con letras de hora | `UnsupportedTemporalTypeException` |
| Hueco del horario de verano | Se adelanta lo que dura el hueco |
| `LocalDateTime` | No tiene zona: no es un momento real hasta que le pones una |
| `Instant` + `Period.ofMonths(1)` | No se soporta (un Instant no tiene calendario) |
| `ChronoUnit.DAYS.between(a, b)` | Inicio incluido, fin excluido; negativo si `b` es antes que `a` |

## Puntos clave

- **LocalDate / LocalTime / LocalDateTime** para valores locales; **ZonedDateTime** para un momento en un lugar; **Instant** para guardar momentos.
- Todo es **inmutable**: usa siempre el objeto devuelto.
- **Period** = cantidades de calendario (a/m/d); **Duration** = cantidades exactas (h/m/s). Difieren alrededor del horario de verano.
- Guarda en **UTC (`Instant`)** y convierte a la zona del usuario solo para mostrar.
- En los patrones, **las mayúsculas importan**: `MM` mes, `mm` minutos, `HH` 0-23, `hh` 1-12.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
