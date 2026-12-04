# Template Method

> **In one sentence:** a base class defines the **fixed order of the steps** of an algorithm, and subclasses **fill in only the steps that vary**.

**Category:** behavioral

## The problem

Every night you import product files from suppliers. The CSV importer reads the file, parses each line, validates it, saves in batches and writes an audit log. Then someone **copies** the class for Excel, and later for JSON:

```java
class CsvImporter   { void run(Path p) { read; parseCsv;   validate; saveInBatches; audit; } }
class ExcelImporter { void run(Path p) { read; parseExcel; validate; saveInBatches; audit; } }
class JsonImporter  { void run(Path p) { read; parseJson;  validate; saveInBatches; } }   // forgot the audit!
```

Three classes, 90% identical. When the rules change (new batch size, new audit format), you must remember to change all of them… and one already drifted.

## The solution

Move the **invariant** part (the order of the steps and the common steps) to an **abstract class**, in a `final` method: the **template method**. The parts that vary become **abstract methods** (mandatory) or **hooks** (optional, with a default). Each format only implements what is different.

![An assembly line: fixed stations 1 and 4, a customizable station 2 that alternates CSV and Excel, and an optional hook at station 3](template-method.svg)

## The structure

Press **Play**:

```widget
{ "type": "uml", "src": "template-method-uml.json" }
```

## See it in action

```widget
{ "type": "flow", "src": "template-method-flow.json" }
```

## Example: product importers

```java
public abstract class ProductImporter {

    // The TEMPLATE METHOD: final, the order of the steps is not negotiable
    public final ImportReport importFile(Path path) {
        List<String> lines = read(path);                     // fixed
        List<Product> products = lines.stream()
                .map(this::parse)                            // abstract
                .filter(this::validate)                      // hook
                .toList();
        save(products);                                      // fixed
        audit(path, lines.size(), products.size());          // fixed: can't be forgotten
        return new ImportReport(lines.size(), products.size());
    }

    protected abstract Product parse(String line);           // subclasses MUST implement

    protected boolean validate(Product product) {            // hook: subclasses MAY override
        return true;
    }

    private List<String> read(Path path) { … }
    private void save(List<Product> products) { … }          // batches of 500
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
    protected boolean validate(Product product) {            // overrides the hook
        return product.price() != null;
    }
}
```

Adding XML = **one class with one method**. It can't forget the audit, because it doesn't control the flow.

> **The Hollywood principle:** *"Don't call us, we'll call you."* The subclass never calls `save()` or `audit()`; the base class calls the subclass's `parse()` at the right moment.

## The modern variant: callbacks instead of subclasses

Spring's `*Template` classes keep the fixed workflow but receive the variable step as a **lambda** (no inheritance):

```java
// JdbcTemplate: connection, statement, result set, exceptions and closing are FIXED;
// you provide only the SQL and how to map each row
List<Product> products = jdbcTemplate.query(
        "SELECT sku, name, price FROM product WHERE active = true",
        (rs, rowNum) -> new Product(rs.getString("sku"), rs.getString("name"), rs.getBigDecimal("price")));

// TransactionTemplate: begin/commit/rollback are FIXED; you provide the work
transactionTemplate.executeWithoutResult(status -> orders.save(order));
```

## Template methods you already use

| Where | Template method → steps you provide |
| --- | --- |
| `HttpServlet.service()` | → `doGet()`, `doPost()`… |
| `AbstractList` | → `get(int)`, `size()`; you get `iterator()`, `contains()`, `indexOf()` for free |
| `InputStream.read(byte[])` | → the abstract `read()` |
| Spring `OncePerRequestFilter.doFilter()` | → `doFilterInternal()` |
| `JdbcTemplate`, `RestTemplate`, `TransactionTemplate`, `KafkaTemplate` | → callbacks (lambdas) |
| JUnit lifecycle | `@BeforeEach` → test → `@AfterEach` |

## Template Method vs. Strategy

| | Template Method | Strategy |
| --- | --- | --- |
| Mechanism | **Inheritance** | **Composition** |
| What varies | **Some steps** | The **whole** algorithm |
| Decided | When you choose the subclass (compile time) | At **runtime** |
| Control of the flow | The **base class** | The **context** delegates completely |
| Granularity | Several small steps can vary | One interface method per strategy |

## Advantages

- **No duplication:** the common steps live in one place.
- **Guaranteed order:** subclasses can't skip or reorder mandatory steps.
- **Small subclasses:** each one implements only what is different.
- **Controlled extension points:** hooks show exactly what may be customized.

## Disadvantages

- **Inheritance coupling:** changes in the base class affect every subclass; Java allows only one parent.
- **Harder to follow:** the flow jumps between base class and subclass.
- **Rigid:** combining variants (Excel *and* strict validation *and* another save) leads to many subclasses; Strategy or callbacks scale better.
- **Liskov risks** if a subclass's step breaks the base class's expectations.

## When to use it

- ✅ Several classes run **the same steps in the same order**, with small differences.
- ✅ You must **guarantee** that some steps always happen (audit, security checks, cleanup).
- ✅ Frameworks and libraries that offer **extension points**.
- ❌ The whole algorithm changes, or you need to swap behavior at runtime: use Strategy.

## Common mistakes

1. Forgetting `final` on the template method.
2. Too many abstract methods: subclasses become big again. Prefer hooks with sensible defaults.
3. Subclasses that call `super` steps in unexpected orders.
4. Deep hierarchies (base → abstract CSV → special CSV → …).
5. Using inheritance when a callback/lambda would be simpler.

## Related patterns

- **Strategy:** composition alternative; swaps the whole algorithm.
- **Factory Method:** often one of the steps of a template method.
- **Hooks / callbacks:** the functional version of the same idea.

## Key takeaways

- Template Method = **`final` skeleton in the base class + variable steps in subclasses**.
- Three kinds of steps: **fixed**, **abstract** and **hooks**.
- *"Don't call us, we'll call you."*
- Spring's `*Template` classes use the **callback** variant.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
