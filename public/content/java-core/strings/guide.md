# Strings & Text

> **In one sentence:** a `String` is an **immutable** sequence of characters: every "change" creates a **new** String, literals are shared in the **String pool**, you compare them with **`equals()`**, and you use **`StringBuilder`** when you need to build text step by step.

**OCP 1Z0-830 coverage:** creating and manipulating `String` and `StringBuilder`, the String pool, equality, common methods, text blocks, concatenation rules.

## 1. Creating strings

```java
String name = "Ana";                    // literal ✅ (the usual way)
String copy = new String("Ana");        // new object (almost never needed)
String empty = "";                      // empty, but NOT null
String nothing = null;                  // no object at all
char[] letters = {'J', 'a', 'v', 'a'};
String fromChars = new String(letters); // "Java"
String number = String.valueOf(42);     // "42"
```

A `String` is an **object** (a reference type), even though it looks like a primitive. That's why it has methods: `name.length()`, `name.toUpperCase()`…

## 2. The String pool and equality

![a and b point to the same "Java" object in the String pool; c, created with new, points to a different object; a == b is true, a == c is false, a.equals(c) is true](string-pool.svg)

| Comparison | Compares | Use it for |
| --- | --- | --- |
| `a == b` | **References**: are they the same object? | Almost never for Strings |
| `a.equals(b)` | **Characters**, case-sensitive | ✅ Always |
| `a.equalsIgnoreCase(b)` | Characters, ignoring upper/lower case | Emails, codes typed by users |
| `a.compareTo(b)` | Alphabetical order: `< 0`, `0`, `> 0` | Sorting |

```java
String input = null;
input.equals("yes");        // 💥 NullPointerException
"yes".equals(input);        // ✅ false: put the literal first
```

> `intern()` returns the pooled version of a String: `new String("Java").intern() == "Java"` is `true`. Also, `"Ja" + "va" == "Java"` is `true` because both literals are joined **at compile time**.

## 3. Immutability

![On the left, s.concat("!") creates a new "Hi!" object that is lost while s still points to "Hi"; on the right, sb.append("!") changes the same StringBuilder object](immutability.svg)

```java
String s = "hi";
s.toUpperCase();            // returns "HI"... and the result is thrown away
System.out.println(s);      // hi
s = s.toUpperCase();        // ✅ keep the new String
System.out.println(s);      // HI
```

**Why immutable?** Strings are shared (the pool), used as `HashMap` keys and passed everywhere. If they could change, one part of the program could break another. Immutable objects are also **thread-safe**.

## 4. Indexes: the most common source of mistakes

![The string "Java 21!" with indexes 0 to 7; substring(1, 4) highlights "ava"; charAt(8) throws StringIndexOutOfBoundsException](indexes.svg)

| Method | Example on `"Java 21!"` | Result |
| --- | --- | --- |
| `length()` | `s.length()` | `8` |
| `charAt(i)` | `s.charAt(5)` | `'2'` |
| `indexOf(x)` / `lastIndexOf(x)` | `s.indexOf('a')` / `s.lastIndexOf('a')` | `1` / `3` |
| `indexOf(x, from)` | `s.indexOf('a', 2)` | `3` |
| `substring(begin)` | `s.substring(5)` | `"21!"` |
| `substring(begin, end)` | `s.substring(0, 4)` | `"Java"` (end **excluded**) |
| `contains`, `startsWith`, `endsWith` | `s.startsWith("Ja")` | `true` |

> 🎯 `substring(3, 3)` is `""` (legal). `substring(4, 2)` and any index `> length()` throw `StringIndexOutOfBoundsException`.

## 5. Methods you must know

| Group | Methods | Note |
| --- | --- | --- |
| Case | `toUpperCase()`, `toLowerCase()` | Return a new String |
| Whitespace | `strip()`, `stripLeading()`, `stripTrailing()`, `trim()` | `strip` understands Unicode; `trim` only ASCII ≤ space |
| Checks | `isEmpty()`, `isBlank()` | `"  ".isEmpty()` → `false`; `"  ".isBlank()` → `true` |
| Replace | `replace('a', 'o')`, `replace("ab", "x")` | Replaces **all** occurrences |
| Split / join | `split(",")`, `String.join("-", list)` | `split` uses a regex |
| Repeat / lines | `"ab".repeat(3)`, `text.lines()` | `"ababab"`; a `Stream<String>` |
| Format | `String.format("%s is %d", name, age)`, `"%.2f".formatted(9.5)` | `%s` text, `%d` int, `%.2f` 2 decimals, `%n` newline |
| Characters | `chars()`, `toCharArray()` | Stream of ints / `char[]` |
| Indent | `indent(2)`, `stripIndent()`, `translateEscapes()` | `indent` also normalizes line endings |

## 6. Concatenation rules

`+` is evaluated **left to right**. As soon as one operand is a String, `+` means "join text":

```java
System.out.println(1 + 2 + "3");      // "33"   (1+2=3, then 3+"3")
System.out.println("1" + 2 + 3);      // "123"  ("1"+2="12", then "12"+3)
System.out.println("1" + (2 + 3));    // "15"   (parentheses first)
System.out.println('a' + 'b' + "c");  // "195c" (char + char = int 97+98!)
String s = null;
System.out.println("value: " + s);    // "value: null" (no exception)
s += "x";                             // "nullx"
```

## 7. StringBuilder: mutable text

```java
var sb = new StringBuilder();          // empty, capacity 16
for (String word : words) {
    sb.append(word).append(", ");      // the same object grows
}
sb.setLength(sb.length() - 2);         // remove the last ", "
String result = sb.toString();         // convert when you're done
```

Watch a chain of calls change **one** object:

```widget
{ "type": "flow", "src": "builder-flow.json" }
```

| Method | Effect | Returns |
| --- | --- | --- |
| `append(x)` | Adds at the end (any type) | the **same** builder |
| `insert(i, x)` | Inserts before index `i` | the same builder |
| `delete(start, end)` / `deleteCharAt(i)` | Removes (end excluded) | the same builder |
| `replace(start, end, str)` | Replaces a range (≠ String.replace!) | the same builder |
| `reverse()` | Flips the content | the same builder |
| `setCharAt(i, c)`, `setLength(n)` | Changes one char / truncates | `void` |
| `charAt`, `indexOf`, `length`, `substring` | Same as String | `substring` returns a **String** |

> 🎯 `StringBuilder` does **not** override `equals()`: `new StringBuilder("a").equals(new StringBuilder("a"))` is `false`. Compare with `toString().equals(...)` or `compareTo(...) == 0`.

## 8. Text blocks (Java 15+)

```java
String json = """
    {
      "id": 42,
      "name": "Ana"
    }
    """;
```

- Starts with `"""` **followed by a line break** (`"""{` on the same line doesn't compile).
- **Incidental whitespace** (the indentation common to all lines, including the closing `"""`) is removed.
- If the closing `"""` is on its own line, the text **ends with `\n`**; put it right after the last character to avoid that.
- Escapes: `\` at the end of a line = **no line break**; `\s` = a space that is kept; `\"""` to write three quotes.

## 🎯 OCP exam traps

| Trap | Watch out |
| --- | --- |
| `s.toUpperCase();` without reassigning | `s` doesn't change |
| `==` between Strings | `true` only for the same object (literals, compile-time constants) |
| `substring(begin, end)` | `end` is **excluded**; result length = `end - begin` |
| `1 + 2 + "3"` vs `"1" + 2 + 3` | `"33"` vs `"123"` |
| `'a' + 'b'` | `195` (an `int`!) |
| `StringBuilder.equals` | compares references |
| `sb.substring(...)` | returns a String and does **not** change `sb` |
| `String.replace` vs `StringBuilder.replace` | `(old, new)` vs `(start, end, str)` |
| `isEmpty` vs `isBlank`, `trim` vs `strip` | blank = only whitespace; strip = Unicode |
| Text block opening | `"""` must be followed by a new line |

## Key takeaways

- Strings are **immutable**: methods return **new** Strings; reassign to keep them.
- Compare with **`equals()`** (literal first to avoid `null` problems), not with `==`.
- Indexes start at **0**; ranges are **[begin, end)**.
- `+` goes left to right; once there's a String, it concatenates.
- Use **`StringBuilder`** to build text in loops; it changes the **same** object.
- **Text blocks** (`"""`) for multi-line text like JSON or SQL.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
