# Template Method

> **En una frase:** una clase base define el **orden fijo de los pasos** de un algoritmo, y las subclases **llenan solo los pasos que varían**.

**Categoría:** comportamiento

## El problema

Cada noche importas archivos de productos de los proveedores. El importador CSV lee el archivo, parsea cada línea, la valida, guarda por lotes y escribe un log de auditoría. Luego alguien **copia** la clase para Excel, y después para JSON:

```java
class CsvImporter   { void run(Path p) { read; parseCsv;   validate; saveInBatches; audit; } }
class ExcelImporter { void run(Path p) { read; parseExcel; validate; saveInBatches; audit; } }
class JsonImporter  { void run(Path p) { read; parseJson;  validate; saveInBatches; } }   // ¡olvidó la auditoría!
```

Tres clases, 90% idénticas. Cuando cambian las reglas (nuevo tamaño de lote, nuevo formato de auditoría), debes acordarte de cambiarlas todas… y una ya se desvió.

## La solución

Mueve la parte **invariable** (el orden de los pasos y los pasos comunes) a una **clase abstracta**, en un método `final`: el **método plantilla**. Las partes que varían se vuelven **métodos abstractos** (obligatorios) o **hooks** (opcionales, con un valor por defecto). Cada formato solo implementa lo que es distinto.

![Una línea de ensamblaje: estaciones fijas 1 y 4, una estación 2 personalizable que alterna CSV y Excel, y un hook opcional en la estación 3](template-method.es.svg)

## La estructura

Presiona **Reproducir**:

```widget
{ "type": "uml", "src": "template-method-uml.json" }
```

## Míralo en acción

```widget
{ "type": "flow", "src": "template-method-flow.json" }
```

## Ejemplo: importadores de productos

```java
public abstract class ProductImporter {

    // El MÉTODO PLANTILLA: final, el orden de los pasos no se negocia
    public final ImportReport importFile(Path path) {
        List<String> lines = read(path);                     // fijo
        List<Product> products = lines.stream()
                .map(this::parse)                            // abstracto
                .filter(this::validate)                      // hook
                .toList();
        save(products);                                      // fijo
        audit(path, lines.size(), products.size());          // fijo: no se puede olvidar
        return new ImportReport(lines.size(), products.size());
    }

    protected abstract Product parse(String line);           // las subclases DEBEN implementarlo

    protected boolean validate(Product product) {            // hook: las subclases PUEDEN sobrescribirlo
        return true;
    }

    private List<String> read(Path path) { … }
    private void save(List<Product> products) { … }          // lotes de 500
    private void audit(Path path, int read, int saved) { … }
}

public class CsvImporter extends ProductImporter {
    @Override
    protected Product parse(String line) {
        String[] f = line.split(";");
        return new Product(f[0], f[1], new BigDecimal(f[2]));
    }
}

public class ExcelImporter extends ProductImporter {
    @Override
    protected Product parse(String row) { … }

    @Override
    protected boolean validate(Product product) {            // sobrescribe el hook
        return product.price() != null;
    }
}
```

Agregar XML = **una clase con un método**. No puede olvidar la auditoría, porque no controla el flujo.

> **El principio de Hollywood:** *"No nos llames, nosotros te llamamos."* La subclase nunca llama a `save()` ni a `audit()`; la clase base llama al `parse()` de la subclase en el momento correcto.

## La variante moderna: callbacks en lugar de subclases

Las clases `*Template` de Spring mantienen el flujo fijo pero reciben el paso variable como un **lambda** (sin herencia):

```java
// JdbcTemplate: la conexión, el statement, el result set, las excepciones y el cierre son FIJOS;
// tú aportas solo el SQL y cómo mapear cada fila
List<Product> products = jdbcTemplate.query(
        "SELECT sku, name, price FROM product WHERE active = true",
        (rs, rowNum) -> new Product(rs.getString("sku"), rs.getString("name"), rs.getBigDecimal("price")));

// TransactionTemplate: begin/commit/rollback son FIJOS; tú aportas el trabajo
transactionTemplate.executeWithoutResult(status -> orders.save(order));
```

## Métodos plantilla que ya usas

| Dónde | Método plantilla → pasos que tú aportas |
| --- | --- |
| `HttpServlet.service()` | → `doGet()`, `doPost()`… |
| `AbstractList` | → `get(int)`, `size()`; obtienes gratis `iterator()`, `contains()`, `indexOf()` |
| `InputStream.read(byte[])` | → el `read()` abstracto |
| `OncePerRequestFilter.doFilter()` de Spring | → `doFilterInternal()` |
| `JdbcTemplate`, `RestTemplate`, `TransactionTemplate`, `KafkaTemplate` | → callbacks (lambdas) |
| Ciclo de vida de JUnit | `@BeforeEach` → prueba → `@AfterEach` |

## Template Method vs. Strategy

| | Template Method | Strategy |
| --- | --- | --- |
| Mecanismo | **Herencia** | **Composición** |
| Qué varía | **Algunos pasos** | **Todo** el algoritmo |
| Se decide | Al elegir la subclase (compilación) | En **ejecución** |
| Control del flujo | La **clase base** | El **contexto** delega por completo |
| Granularidad | Pueden variar varios pasos pequeños | Un método de interfaz por estrategia |

## Ventajas

- **Sin duplicación:** los pasos comunes viven en un solo lugar.
- **Orden garantizado:** las subclases no pueden saltarse ni reordenar los pasos obligatorios.
- **Subclases pequeñas:** cada una implementa solo lo distinto.
- **Puntos de extensión controlados:** los hooks muestran exactamente qué se puede personalizar.

## Desventajas

- **Acoplamiento por herencia:** los cambios en la clase base afectan a todas las subclases; Java solo permite un padre.
- **Más difícil de seguir:** el flujo salta entre la clase base y la subclase.
- **Rígido:** combinar variantes (Excel *y* validación estricta *y* otro guardado) lleva a muchas subclases; Strategy o los callbacks escalan mejor.
- **Riesgos de Liskov** si el paso de una subclase rompe lo que espera la clase base.

## Cuándo usarlo

- ✅ Varias clases ejecutan **los mismos pasos en el mismo orden**, con pequeñas diferencias.
- ✅ Debes **garantizar** que algunos pasos siempre ocurran (auditoría, chequeos de seguridad, limpieza).
- ✅ Frameworks y librerías que ofrecen **puntos de extensión**.
- ❌ Cambia todo el algoritmo, o necesitas cambiar el comportamiento en ejecución: usa Strategy.

## Errores comunes

1. Olvidar `final` en el método plantilla.
2. Demasiados métodos abstractos: las subclases vuelven a ser grandes. Prefiere hooks con valores por defecto sensatos.
3. Subclases que llaman a pasos de `super` en órdenes inesperados.
4. Jerarquías profundas (base → CSV abstracto → CSV especial → …).
5. Usar herencia cuando un callback/lambda sería más simple.

## Patrones relacionados

- **Strategy:** alternativa con composición; cambia todo el algoritmo.
- **Factory Method:** a menudo es uno de los pasos de un método plantilla.
- **Hooks / callbacks:** la versión funcional de la misma idea.

## Puntos clave

- Template Method = **esqueleto `final` en la clase base + pasos variables en las subclases**.
- Tres tipos de pasos: **fijos**, **abstractos** y **hooks**.
- *"No nos llames, nosotros te llamamos."*
- Las clases `*Template` de Spring usan la variante con **callbacks**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
