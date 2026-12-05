# I/O & NIO.2

> **In one sentence:** use **`Path`** to describe where a file is and the **`Files`** utility class to read, write, copy, move, delete and walk files (NIO.2); underneath, the classic **`java.io`** streams move **bytes** (`InputStream`/`OutputStream`) or **characters** (`Reader`/`Writer`), wrapped in layers that add buffering and conversion.

**OCP 1Z0-830 coverage:** `Path` and its operations, `Files` (read, write, copy, move, delete, create, attributes, `list`/`walk`/`find`/`lines`), byte and character streams, buffering, `Console`, serialization (`Serializable`, `transient`).

## 1. Path: describing a location

![The path /home/ana/docs/../report.txt split into the root and names 0 to 4, with getRoot, getFileName, getParent, getNameCount, getName(1), normalize and resolve results](path.svg)

```java
Path p = Path.of("/home/ana/docs/../report.txt");   // or Paths.get(...)
Path relative = Path.of("docs", "2026", "march.csv"); // docs/2026/march.csv

p.isAbsolute();                     // true
p.normalize();                      // /home/ana/report.txt
p.toAbsolutePath();                 // a relative path becomes absolute (from the working dir)
p.getParent().resolve("img.png");   // join paths
Path.of("/home/ana").relativize(Path.of("/home/bob/x.txt"));   // ../bob/x.txt
p.toRealPath();                     // resolves links; ⚠ throws if the file doesn't exist
```

| Method | Rule to remember |
| --- | --- |
| `resolve(other)` | If `other` is **absolute**, returns `other` |
| `relativize(other)` | Both absolute or both relative, otherwise `IllegalArgumentException` |
| `normalize()` | Removes `.` and `name/..`; doesn't check the disk |
| `getName(i)` / `getNameCount()` | Indexes start at 0 and **don't include the root** |
| `subpath(from, to)` | `to` excluded |

## 2. Files: doing things

```java
// Reading
String all = Files.readString(path);                    // whole file (UTF-8)
List<String> lines = Files.readAllLines(path);          // whole file as a List
try (Stream<String> s = Files.lines(path)) {            // lazy: one line at a time
    s.filter(l -> l.contains("ERROR")).forEach(System.out::println);
}

// Writing
Files.writeString(path, "hello");                       // creates or OVERWRITES
Files.writeString(path, "more", StandardOpenOption.APPEND);
Files.write(path, List.of("a", "b"));

// Managing
Files.exists(path); Files.isDirectory(path); Files.size(path); Files.isSameFile(a, b);
Files.createDirectory(dir);         // parent must exist
Files.createDirectories(dir);       // creates parents too, no error if it exists
Files.copy(src, dst, StandardCopyOption.REPLACE_EXISTING);
Files.move(src, dst, StandardCopyOption.ATOMIC_MOVE);
Files.delete(path);                 // NoSuchFileException if missing, DirectoryNotEmptyException if not empty
Files.deleteIfExists(path);         // returns false if missing

// Exploring (all return Streams: close them!)
try (var entries = Files.list(dir)) { … }               // one level
try (var tree = Files.walk(dir, 3)) { … }               // recursive, max depth 3
try (var found = Files.find(dir, 10, (p, attrs) -> attrs.size() > 1_000_000)) { … }
```

Follow a file through `Files.lines`:

```widget
{ "type": "flow", "src": "read-flow.json" }
```

## 3. java.io streams

![FileInputStream reads bytes, wrapped by InputStreamReader that turns them into characters, wrapped by BufferedReader that reads lines; a table compares byte and character classes](io-layers.svg)

```java
try (var reader = new BufferedReader(new InputStreamReader(new FileInputStream("orders.csv"), StandardCharsets.UTF_8));
     var writer = new PrintWriter(new BufferedWriter(new FileWriter("out.txt")))) {
    String line;
    while ((line = reader.readLine()) != null) {     // null = end of file
        writer.println(line.toUpperCase());
    }
}
```

| | Bytes | Characters |
| --- | --- | --- |
| Abstract base | `InputStream`, `OutputStream` | `Reader`, `Writer` |
| Files | `FileInputStream`, `FileOutputStream` | `FileReader`, `FileWriter` |
| Buffering | `BufferedInputStream`, `BufferedOutputStream` | `BufferedReader` (`readLine`), `BufferedWriter` (`newLine`) |
| Bridges | `InputStreamReader` (bytes → chars), `OutputStreamWriter` (chars → bytes) | |
| Objects / formatted text | `ObjectInputStream`, `ObjectOutputStream` | `PrintWriter` (`println`, `printf`) |

> `read()` returns an `int`: the next byte/char, or **-1** at the end. `readLine()` returns **`null`** at the end.

## 4. Serialization

```java
public class Session implements Serializable {
    private static final long serialVersionUID = 1L;
    private String user;
    private transient String password;     // NOT saved: comes back as null
    private static int count;              // static: never saved
}

try (var out = new ObjectOutputStream(Files.newOutputStream(file))) { out.writeObject(session); }
try (var in = new ObjectInputStream(Files.newInputStream(file))) { Session s = (Session) in.readObject(); }
```

- The class (and the objects it references) must implement `Serializable`, or you get `NotSerializableException`.
- When reading, the constructor of a `Serializable` class is **not** called; the first non-serializable parent's no-arg constructor is.
- Prefer JSON or a database for real persistence; serialization is fragile and a security risk with untrusted data.

## 5. Console input

```java
Console console = System.console();                 // null when not in a real terminal (e.g. in an IDE)
String name = console.readLine("Name: ");
char[] pwd = console.readPassword("Password: ");    // not echoed
var in = new BufferedReader(new InputStreamReader(System.in));
```

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| `Path.of("x")` with a missing file | No error: `Path` doesn't touch the disk |
| `resolve` with an absolute argument | Returns the argument |
| `relativize` absolute + relative | `IllegalArgumentException` |
| `getNameCount()` | Root not counted |
| `Files.copy`/`move` to an existing target | `FileAlreadyExistsException` without `REPLACE_EXISTING` |
| `Files.delete` on a non-empty directory | `DirectoryNotEmptyException` |
| `Files.createDirectory` without the parent | `NoSuchFileException` |
| `Files.lines`/`list`/`walk` | Must be closed (try-with-resources) |
| `writeString` without options | Overwrites the file |
| `transient` / `static` fields | Not serialized |
| `System.console()` | Can return `null` |
| `read()` end of stream | `-1`; `readLine()` → `null` |
| Byte vs char classes | `…Stream` = bytes, `Reader`/`Writer` = characters |

## Key takeaways

- **`Path`** describes a location (immutable, no disk access); **`Files`** does the work.
- `Files.readString` / `readAllLines` for small files, **`Files.lines`** for big ones (close it!).
- Copy/move need **`REPLACE_EXISTING`** to overwrite; delete needs **empty** directories.
- `java.io`: **bytes** (`InputStream`/`OutputStream`) vs **characters** (`Reader`/`Writer`), wrapped in layers (buffering, conversion).
- **Serialization**: `Serializable`, `transient` and `static` fields are skipped.
- Always close streams with **try-with-resources**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
