# Control Flow & Pattern Matching

> **In one sentence:** control flow decides **which** lines run and **how many times**: `if` and `switch` choose a path, loops repeat code, `break`/`continue` jump, and modern Java adds **switch expressions** and **pattern matching** to test a value's type and extract its data in one step.

**OCP 1Z0-830 coverage:** `if`/`else`, the ternary operator, `switch` statements and expressions, `while`, `do-while`, `for`, enhanced `for`, `break`/`continue` with labels, pattern matching for `instanceof` and `switch`, record patterns.

## 1. Making decisions: if / else

```java
int score = 72;

if (score >= 90) {
    grade = "A";
} else if (score >= 70) {      // checked only if the first condition was false
    grade = "B";
} else {
    grade = "C";
}

String result = score >= 60 ? "pass" : "fail";   // ternary: a compact if/else that RETURNS a value
```

- The condition must be a **`boolean`**: `if (score)` doesn't compile (Java is not C).
- Without braces, `if` controls **only the next statement**. Always use braces.

```java
if (score > 90)
    System.out.println("Great");
    System.out.println("Bonus!");   // ⚠ ALWAYS runs: the indentation lies
```

## 2. Loops

![Four cards: while prints nothing because the condition is false at the start, do-while prints 5 once, for prints 0 1 2, and for-each prints 7 8 9](loops.svg)

```java
for (int i = 0; i < 3; i++) { … }        // init; condition; update — all three are optional
for (;;) { … }                           // infinite loop (needs a break)
for (int i = 0, j = 10; i < j; i++, j--) // several variables of the SAME type
for (String name : names) { … }          // enhanced for: arrays and any Iterable
```

| Loop | Checks the condition | Body runs at least | Use it when |
| --- | --- | --- | --- |
| `while` | **Before** each iteration | 0 times | You don't know how many times |
| `do-while` | **After** each iteration | **1 time** | Ask the user at least once |
| `for` | Before each iteration | 0 times | You count (indexes) |
| enhanced `for` | — | 0 times | You visit every element, no index needed |

> ⚠ In an enhanced `for`, the loop variable is a **copy**: `for (int x : arr) x = 0;` doesn't change the array. And you can't remove elements from a list while iterating it (`ConcurrentModificationException`).

## 3. Jumping: break, continue and labels

| Statement | Effect |
| --- | --- |
| `break` | Exits the **closest** loop or switch |
| `continue` | Skips to the **next iteration** of the closest loop |
| `break label` | Exits the **labeled** loop (even from a nested loop) |
| `continue label` | Next iteration of the **labeled** loop |
| `return` | Exits the whole **method** |

Trace this classic exam question step by step:

```widget
{ "type": "flow", "src": "labels-flow.json" }
```

```java
outer:
for (int i = 1; i <= 3; i++) {
    for (int j = 1; j <= 3; j++) {
        if (i == 3) break outer;
        if (j == 2) continue outer;
        System.out.print(i + "" + j + " ");
    }
}
// Output: 11 21
```

**Unreachable code doesn't compile:**

```java
while (true) { … }            // no break inside
System.out.println("done");   // ❌ unreachable statement

return x;
x++;                          // ❌ unreachable statement
```

## 4. switch: statement vs. expression

![Left: a classic switch with colons; with day = 1 it prints Mon and Tue because case 1 has no break. Right: a switch expression with arrows returns "Mon" and never falls through](switch.svg)

```java
// Switch EXPRESSION (Java 14+): returns a value
String type = switch (day) {
    case SATURDAY, SUNDAY -> "weekend";          // several labels in one case
    case MONDAY -> {
        log("start of the week");
        yield "weekday";                          // yield returns from a block
    }
    default -> "weekday";
};                                                // ⚠ semicolon: it's an expression
```

| | Classic statement (`case X:`) | Arrow form (`case X ->`) |
| --- | --- | --- |
| Fall-through | ✅ yes, until `break` | ❌ never |
| Returns a value | No (unless used as expression) | Yes, as a switch expression |
| Must be exhaustive | No (as a statement) | **Yes**, when it's an expression |
| Several values | `case 1: case 2:` | `case 1, 2 ->` |

**Types allowed in the selector:** `int`, `short`, `byte`, `char`, their wrappers, `String` and `enum`. **Not** `long`, `float`, `double` or `boolean`… unless you use **pattern matching** (any reference type).

**Case labels must be compile-time constants:** literals, `final` variables initialized with a constant, or enum constants. A normal variable doesn't compile.

## 5. Pattern matching for instanceof (Java 16+)

```java
// Before: test, then cast
if (obj instanceof String) {
    String s = (String) obj;
    System.out.println(s.length());
}

// Now: test, cast and name in one step
if (obj instanceof String s) {
    System.out.println(s.length());
}

if (obj instanceof String s && s.length() > 3) { … }   // ✅ s is known here
if (obj instanceof String s || s.length() > 3) { … }   // ❌ s may not exist after ||

if (!(obj instanceof String s)) {
    return;                       // leave early…
}
System.out.println(s.length());   // ✅ …so here s definitely exists (flow scoping)
```

## 6. Pattern matching for switch (Java 21)

![Six values (150, 7, "hi", Point(1, 2), null, 3.5) each go to the first matching case: guarded Integer, Integer, String, record pattern Point, case null and default](pattern-switch.svg)

```java
record Point(int x, int y) { }

static String describe(Object obj) {
    return switch (obj) {
        case null -> "no value";
        case Integer i when i > 100 -> "big " + i;        // guard with 'when'
        case Integer i -> "number " + i;
        case String s -> "text of " + s.length();
        case Point(int x, int y) -> "point " + (x + y);   // record pattern: deconstruction
        default -> "something else";
    };
}
```

| Rule | Detail |
| --- | --- |
| **Order matters** | The first matching case wins; a case "dominated" by a previous one **doesn't compile** |
| **Exhaustive** | With `Object`, you need `default`; with a **sealed** type, covering every subtype is enough |
| **`null`** | Without `case null`, a `null` selector throws `NullPointerException` (even with `default`) |
| **Guards** | `case Type t when condition ->` |
| **Record patterns** | `case Point(var x, var y)`, can be nested |

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| `if (x = 5)` | Doesn't compile with `int` (needs a `boolean`) |
| `if` without braces | Only the next statement is controlled |
| Missing `break` in `case X:` | Falls through to the next cases |
| Switch expression without `default` | Doesn't compile unless exhaustive (enum/sealed) |
| Missing `;` after a switch expression | Compile error |
| `yield` vs `return` | `yield` gives the value of a switch block; `return` exits the method |
| `long`, `boolean` in a classic switch | Not allowed |
| Non-constant case label | `case myVar:` doesn't compile (unless `final` constant) |
| `do { } while (cond)` | Runs at least once; needs `;` at the end |
| Labeled `break`/`continue` | Affect the **labeled** loop, not the closest one |
| Code after `while (true)` without `break` | Unreachable → doesn't compile |
| Pattern variable scope | Exists after `&&` and after an early `return`, not after `\|\|` |
| Dominated case | `case Integer i` before `case Integer i when …` doesn't compile |

## Key takeaways

- `if`/`else` and the ternary choose a path; conditions must be **`boolean`**.
- `while` may run **0 times**, `do-while` at least **once**; `for` for counting, enhanced `for` for every element.
- `break`/`continue` affect the closest loop; **labels** let you target an outer loop.
- **Arrow switch** never falls through; a **switch expression** returns a value, must be **exhaustive** and uses `yield` in blocks.
- **Pattern matching** tests the type and names the variable at once; in `switch`, the **first matching case wins**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
