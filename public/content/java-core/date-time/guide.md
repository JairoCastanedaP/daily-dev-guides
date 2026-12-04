# Date & Time API

> **In one sentence:** the `java.time` package gives you **immutable** types for each question you can ask about time (**LocalDate** for a date, **LocalTime** for a time, **ZonedDateTime** for a moment in a place, **Instant** for a point on the UTC timeline), plus **Period** and **Duration** for amounts of time and **DateTimeFormatter** for text.

**OCP 1Z0-830 coverage:** `LocalDate`, `LocalTime`, `LocalDateTime`, `ZonedDateTime`, `Instant`, `ZoneId`/`ZoneOffset`, `Period`, `Duration`, `ChronoUnit`, daylight saving time, formatting and parsing with `DateTimeFormatter`.

## 1. Why a new API?

The old `java.util.Date` and `Calendar` were mutable, not thread-safe, had months from **0 to 11**, and mixed dates, times and zones in one confusing class. Since Java 8, use **`java.time`**: clear types, months from **1 to 12**, and **every object is immutable**.

## 2. The types

![LocalDate holds a date, LocalTime a time, LocalDateTime both, ZonedDateTime adds a zone and offset, and Instant is a point on the UTC timeline](types.svg)

```java
LocalDate birthday = LocalDate.of(1995, Month.MAY, 20);      // or (1995, 5, 20)
LocalTime opening = LocalTime.of(9, 0);
LocalDateTime party = LocalDateTime.of(birthday, opening);
ZonedDateTime meeting = ZonedDateTime.of(party, ZoneId.of("America/Bogota"));
Instant now = Instant.now();                                 // for logs, databases, events

LocalDate.now(); LocalDate.parse("2026-12-04");              // ISO format by default
LocalDate.of(2026, 2, 30);                                   // 💥 DateTimeException (validated)
```

| Type | Contains | Use it for |
| --- | --- | --- |
| `LocalDate` | Date | Birthdays, due dates, holidays |
| `LocalTime` | Time | Opening hours, alarms |
| `LocalDateTime` | Date + time, **no zone** | A local event when the zone is obvious |
| `ZonedDateTime` | Date + time + zone (+ offset) | A meeting in a real place; DST-aware arithmetic |
| `OffsetDateTime` | Date + time + fixed offset | APIs, databases with offsets |
| `Instant` | Seconds/nanos since 1970-01-01T00:00Z | **Storing** moments: payments, logs, events |

## 3. Immutable: methods return new objects

```java
LocalDate date = LocalDate.of(2026, 1, 31);
date.plusDays(1);                       // ⚠ result ignored: date is still 2026-01-31
date = date.plusDays(1);                // ✅ 2026-02-01

LocalDate.of(2026, 1, 31).plusMonths(1);   // 2026-02-28 (adjusted to a valid day)
date.withDayOfMonth(1);                 // first day of the month
date.getDayOfWeek();                    // DayOfWeek.SUNDAY
date.isBefore(other); date.isAfter(other); date.isLeapYear();
```

## 4. Period and Duration

![Starting at 12:00 in New York the day before clocks move forward, plus(Period.ofDays(1)) gives 12:00 after only 23 hours, while plus(Duration.ofHours(24)) gives 13:00](period-duration.svg)

```java
Period warranty = Period.of(1, 6, 0);           // P1Y6M  (years, months, days)
Period.between(start, end);                     // between two LocalDates
Duration call = Duration.ofMinutes(90);         // PT1H30M
Duration.between(startTime, endTime);           // between times/instants
ChronoUnit.DAYS.between(start, end);            // a plain long
```

| | `Period` | `Duration` |
| --- | --- | --- |
| Units | Years, months, days | Hours, minutes, seconds, nanos (days = exactly 24 h) |
| Works with | `LocalDate`, `LocalDateTime`, `ZonedDateTime` | `LocalTime`, `LocalDateTime`, `ZonedDateTime`, `Instant` |
| `toString()` | `P1Y6M` | `PT1H30M` |
| On `LocalTime` / `LocalDate` | ❌ Period on a time | ❌ Duration on a date: `UnsupportedTemporalTypeException` |

> ⚠ `Period.ofYears(1).ofMonths(2)` is **`P2M`**: `of…` methods are static, so chaining keeps only the last call. Use `Period.of(1, 2, 0)`.

## 5. Zones and daylight saving time

```widget
{ "type": "flow", "src": "zones-flow.json" }
```

```java
ZoneId bogota = ZoneId.of("America/Bogota");
ZonedDateTime ny = ZonedDateTime.of(LocalDateTime.of(2026, 3, 10, 9, 0), ZoneId.of("America/New_York"));
ny.withZoneSameInstant(bogota);       // 08:00 in Bogotá: same moment
ny.toInstant();                       // 2026-03-10T13:00:00Z
```

**DST rules:**
- **Spring forward** (a gap): a local time that doesn't exist (02:30 on 2026-03-08 in New York) is moved **forward** by the gap → 03:30.
- **Fall back** (an overlap): a local time that happens twice keeps the **earlier** offset by default.
- `plusDays(1)` keeps the wall-clock time; `plusHours(24)` adds exact hours.

## 6. Formatting and parsing

![The pattern dd/MM/yyyy HH:mm mapped letter by letter to 04/12/2026 14:30, with traps: MM vs mm, HH vs hh, yyyy vs YYYY and literal text in quotes](format.svg)

```java
DateTimeFormatter f = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
String text = LocalDateTime.of(2026, 12, 4, 14, 30).format(f);   // "04/12/2026 14:30"
LocalDateTime parsed = LocalDateTime.parse("04/12/2026 14:30", f);

DateTimeFormatter.ISO_LOCAL_DATE;                                // 2026-12-04
DateTimeFormatter.ofPattern("EEEE d 'of' MMMM", Locale.ENGLISH);  // Friday 4 of December
LocalDate.now().format(DateTimeFormatter.ofPattern("HH:mm"));    // 💥 a date has no hours
```

| Letter | Meaning | Example |
| --- | --- | --- |
| `y` | Year | `yyyy` → 2026, `yy` → 26 |
| `M` | Month | `M` → 3, `MM` → 03, `MMM` → Mar, `MMMM` → March |
| `d` | Day of month | `dd` → 04 |
| `E` | Day of week | `EEE` → Fri, `EEEE` → Friday |
| `H` / `h` | Hour 0-23 / 1-12 | `HH` → 14, `hh` → 02 |
| `m` | **Minutes** | `mm` → 30 |
| `s` | Seconds | `ss` → 05 |
| `a` | AM/PM | `PM` |
| `'text'` | Literal text | `'at'` |

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| `date.plusDays(1);` without assigning | No effect: immutable |
| `LocalDate.of(2026, 2, 30)` | `DateTimeException` at runtime |
| Months | 1-12 (`Month.JANUARY` = 1); `DayOfWeek` starts on Monday |
| `Period.ofYears(1).ofMonths(2)` | `P2M` (static methods) |
| `LocalDate.plus(Duration…)` / `plusHours` on a date | `UnsupportedTemporalTypeException` / doesn't exist |
| `Duration.ofDays(1)` toString | `PT24H` |
| Pattern `mm` vs `MM` | Minutes vs month |
| Formatting a date with time letters | `UnsupportedTemporalTypeException` |
| DST gap | Moved forward by the gap length |
| `LocalDateTime` | Has no zone: not a real moment until you add one |
| `Instant` + `Period.ofMonths(1)` | Not supported (an Instant has no calendar) |
| `ChronoUnit.DAYS.between(a, b)` | Start included, end excluded; negative if `b` is before `a` |

## Key takeaways

- **LocalDate / LocalTime / LocalDateTime** for local values; **ZonedDateTime** for a moment in a place; **Instant** to store moments.
- Everything is **immutable**: always use the returned object.
- **Period** = calendar amounts (y/m/d); **Duration** = exact amounts (h/m/s). They differ across DST.
- Store in **UTC (`Instant`)**, convert to the user's zone only for display.
- In patterns, **case matters**: `MM` month, `mm` minutes, `HH` 0-23, `hh` 1-12.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
