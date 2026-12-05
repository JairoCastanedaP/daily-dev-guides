# I/O y NIO.2

> **En una frase:** usa **`Path`** para describir dónde está un archivo y la clase utilitaria **`Files`** para leer, escribir, copiar, mover, borrar y recorrer archivos (NIO.2); por debajo, los streams clásicos de **`java.io`** mueven **bytes** (`InputStream`/`OutputStream`) o **caracteres** (`Reader`/`Writer`), envueltos en capas que agregan buffer y conversión.

**Cobertura OCP 1Z0-830:** `Path` y sus operaciones, `Files` (leer, escribir, copiar, mover, borrar, crear, atributos, `list`/`walk`/`find`/`lines`), streams de bytes y de caracteres, buffers, `Console`, serialización (`Serializable`, `transient`).

## 1. Path: describir una ubicación

![La ruta /home/ana/docs/../report.txt dividida en la raíz y los nombres 0 a 4, con los resultados de getRoot, getFileName, getParent, getNameCount, getName(1), normalize y resolve](path.es.svg)

```java
Path p = Path.of("/home/ana/docs/../report.txt");   // o Paths.get(...)
Path relative = Path.of("docs", "2026", "march.csv"); // docs/2026/march.csv

p.isAbsolute();                     // true
p.normalize();                      // /home/ana/report.txt
p.toAbsolutePath();                 // una ruta relativa se vuelve absoluta (desde el directorio de trabajo)
p.getParent().resolve("img.png");   // unir rutas
Path.of("/home/ana").relativize(Path.of("/home/bob/x.txt"));   // ../bob/x.txt
p.toRealPath();                     // resuelve enlaces; ⚠ lanza excepción si el archivo no existe
```

| Método | Regla para recordar |
| --- | --- |
| `resolve(otra)` | Si `otra` es **absoluta**, devuelve `otra` |
| `relativize(otra)` | Ambas absolutas o ambas relativas; si no, `IllegalArgumentException` |
| `normalize()` | Quita `.` y `nombre/..`; no revisa el disco |
| `getName(i)` / `getNameCount()` | Los índices empiezan en 0 y **no incluyen la raíz** |
| `subpath(desde, hasta)` | `hasta` excluido |

## 2. Files: hacer cosas

```java
// Leer
String all = Files.readString(path);                    // todo el archivo (UTF-8)
List<String> lines = Files.readAllLines(path);          // todo el archivo como List
try (Stream<String> s = Files.lines(path)) {            // perezoso: una línea a la vez
    s.filter(l -> l.contains("ERROR")).forEach(System.out::println);
}

// Escribir
Files.writeString(path, "hello");                       // crea o SOBRESCRIBE
Files.writeString(path, "more", StandardOpenOption.APPEND);
Files.write(path, List.of("a", "b"));

// Administrar
Files.exists(path); Files.isDirectory(path); Files.size(path); Files.isSameFile(a, b);
Files.createDirectory(dir);         // el padre debe existir
Files.createDirectories(dir);       // también crea los padres, sin error si ya existe
Files.copy(src, dst, StandardCopyOption.REPLACE_EXISTING);
Files.move(src, dst, StandardCopyOption.ATOMIC_MOVE);
Files.delete(path);                 // NoSuchFileException si no existe, DirectoryNotEmptyException si no está vacío
Files.deleteIfExists(path);         // devuelve false si no existe

// Explorar (todos devuelven Streams: ¡ciérralos!)
try (var entries = Files.list(dir)) { … }               // un nivel
try (var tree = Files.walk(dir, 3)) { … }               // recursivo, profundidad máxima 3
try (var found = Files.find(dir, 10, (p, attrs) -> attrs.size() > 1_000_000)) { … }
```

Sigue un archivo a través de `Files.lines`:

```widget
{ "type": "flow", "src": "read-flow.json" }
```

## 3. Streams de java.io

![FileInputStream lee bytes, envuelto por InputStreamReader que los convierte en caracteres, envuelto por BufferedReader que lee líneas; una tabla compara las clases de bytes y de caracteres](io-layers.es.svg)

```java
try (var reader = new BufferedReader(new InputStreamReader(new FileInputStream("orders.csv"), StandardCharsets.UTF_8));
     var writer = new PrintWriter(new BufferedWriter(new FileWriter("out.txt")))) {
    String line;
    while ((line = reader.readLine()) != null) {     // null = fin del archivo
        writer.println(line.toUpperCase());
    }
}
```

| | Bytes | Caracteres |
| --- | --- | --- |
| Base abstracta | `InputStream`, `OutputStream` | `Reader`, `Writer` |
| Archivos | `FileInputStream`, `FileOutputStream` | `FileReader`, `FileWriter` |
| Buffer | `BufferedInputStream`, `BufferedOutputStream` | `BufferedReader` (`readLine`), `BufferedWriter` (`newLine`) |
| Puentes | `InputStreamReader` (bytes → caracteres), `OutputStreamWriter` (caracteres → bytes) | |
| Objetos / texto con formato | `ObjectInputStream`, `ObjectOutputStream` | `PrintWriter` (`println`, `printf`) |

> `read()` devuelve un `int`: el siguiente byte/carácter, o **-1** al final. `readLine()` devuelve **`null`** al final.

## 4. Serialización

```java
public class Session implements Serializable {
    private static final long serialVersionUID = 1L;
    private String user;
    private transient String password;     // NO se guarda: vuelve como null
    private static int count;              // static: nunca se guarda
}

try (var out = new ObjectOutputStream(Files.newOutputStream(file))) { out.writeObject(session); }
try (var in = new ObjectInputStream(Files.newInputStream(file))) { Session s = (Session) in.readObject(); }
```

- La clase (y los objetos que referencia) debe implementar `Serializable`, o recibes `NotSerializableException`.
- Al leer, el constructor de una clase `Serializable` **no** se llama; se llama el constructor sin argumentos del primer padre no serializable.
- Prefiere JSON o una base de datos para la persistencia real; la serialización es frágil y un riesgo de seguridad con datos no confiables.

## 5. Entrada por consola

```java
Console console = System.console();                 // null cuando no hay una terminal real (p. ej. en un IDE)
String name = console.readLine("Name: ");
char[] pwd = console.readPassword("Password: ");    // no se muestra
var in = new BufferedReader(new InputStreamReader(System.in));
```

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| `Path.of("x")` con un archivo inexistente | Sin error: `Path` no toca el disco |
| `resolve` con un argumento absoluto | Devuelve el argumento |
| `relativize` absoluta + relativa | `IllegalArgumentException` |
| `getNameCount()` | La raíz no cuenta |
| `Files.copy`/`move` a un destino existente | `FileAlreadyExistsException` sin `REPLACE_EXISTING` |
| `Files.delete` sobre un directorio no vacío | `DirectoryNotEmptyException` |
| `Files.createDirectory` sin el padre | `NoSuchFileException` |
| `Files.lines`/`list`/`walk` | Deben cerrarse (try-with-resources) |
| `writeString` sin opciones | Sobrescribe el archivo |
| Campos `transient` / `static` | No se serializan |
| `System.console()` | Puede devolver `null` |
| Fin de stream con `read()` | `-1`; `readLine()` → `null` |
| Clases de bytes vs caracteres | `…Stream` = bytes, `Reader`/`Writer` = caracteres |

## Puntos clave

- **`Path`** describe una ubicación (inmutable, sin acceso al disco); **`Files`** hace el trabajo.
- `Files.readString` / `readAllLines` para archivos pequeños, **`Files.lines`** para los grandes (¡ciérralo!).
- Copiar/mover necesitan **`REPLACE_EXISTING`** para sobrescribir; borrar necesita directorios **vacíos**.
- `java.io`: **bytes** (`InputStream`/`OutputStream`) vs **caracteres** (`Reader`/`Writer`), envueltos en capas (buffer, conversión).
- **Serialización**: `Serializable`; los campos `transient` y `static` se omiten.
- Cierra siempre los streams con **try-with-resources**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
