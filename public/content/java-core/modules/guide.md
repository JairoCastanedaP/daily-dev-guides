# Modules (JPMS)

> **In one sentence:** a **module** (Java 9+) is a named group of packages with a `module-info.java` that declares what it **requires** and what it **exports**; packages that aren't exported are **invisible** to other modules, even their `public` classes. That's **strong encapsulation**, plus reliable dependencies and smaller runtimes with `jlink`.

**OCP 1Z0-830 coverage:** `module-info.java` directives (`requires`, `requires transitive`, `requires static`, `exports`, `exports … to`, `opens`, `uses`, `provides … with`), named / automatic / unnamed modules, the module path, compiling and running modular code, services with `ServiceLoader`, `jdeps` and `jlink`.

## 1. The problem modules solve

Before Java 9, **`public` meant public to the whole world**. A class in `com.shop.orders.internal` could be used by any jar on the classpath, so "internal" was just a hope. And the classpath had no idea which jars depended on which: a missing jar was discovered at runtime with `NoClassDefFoundError`.

![Module shop.app requires shop.orders; the exported package com.shop.orders.api is accessible, the internal package is locked; java.base is required implicitly](module-graph.svg)

## 2. module-info.java

![Each directive of a module-info.java file with an explanation: requires, requires transitive, requires static, exports, exports to, opens, uses and provides with](module-info.svg)

| Directive | Meaning |
| --- | --- |
| `requires M;` | I need module M (at compile time and runtime) |
| `requires transitive M;` | …and every module that requires me can also read M |
| `requires static M;` | Needed only at compile time (optional at runtime) |
| `exports p;` | Other modules can use the **public** types of package p |
| `exports p to M1, M2;` | Only those modules can (qualified export) |
| `opens p;` | Allows **deep reflection** at runtime (private fields): Jackson, JPA |
| `open module M { }` | Opens **every** package |
| `uses S;` | This module looks up implementations of service S |
| `provides S with Impl;` | This module offers Impl as an implementation of S |

> `java.base` is required **implicitly** by every module. Any other JDK module (`java.sql`, `java.net.http`, `java.logging`…) must be required.

## 3. Compiling and running

```bash
# Layout: src/com.shop.orders/module-info.java + src/com.shop.orders/com/shop/orders/...
javac -d out --module-source-path src --module com.shop.orders,com.shop.app

java --module-path out --module com.shop.app/com.shop.app.Main
java -p out -m com.shop.app/com.shop.app.Main          # short options

java --list-modules                                    # modules in the JDK
java --describe-module java.sql                         # what a module requires/exports
jar --describe-module --file orders.jar                 # (-d) same, for a jar
jdeps --module-path out -s orders.jar                   # dependency summary
jlink --module-path out --add-modules com.shop.app --output myruntime   # custom runtime
```

## 4. Three kinds of modules

| Kind | How it appears | Name | Exports | Can read |
| --- | --- | --- | --- | --- |
| **Named** | Jar with `module-info.class` on the **module path** | From `module-info` | Only what it declares | What it `requires` |
| **Automatic** | Plain jar (no module-info) on the **module path** | `Automatic-Module-Name` in the manifest, or derived from the file name | **Everything** | Every module |
| **Unnamed** | Everything on the **classpath** | None | Everything (to other classpath code) | Every module |

> Named modules **can't** require the unnamed module (it has no name). Automatic modules are the bridge for gradual migration.

## 5. Services: plug-ins without coupling

```widget
{ "type": "flow", "src": "services-flow.json" }
```

```java
// In shop.orders (the consumer): module-info has  uses com.shop.orders.spi.TaxRule;
ServiceLoader<TaxRule> rules = ServiceLoader.load(TaxRule.class);
for (TaxRule rule : rules) { total = rule.apply(total); }
rules.stream().map(ServiceLoader.Provider::get).toList();       // or as a stream

// In shop.tax.eu (a provider): module-info has
//   requires shop.orders;
//   provides com.shop.orders.spi.TaxRule with com.shop.tax.eu.VatRule;
```

The pieces: a **service interface** (`TaxRule`), **providers** (implementations), and the **consumer** that uses `ServiceLoader`.

## 🎯 OCP exam traps

| Trap | Remember |
| --- | --- |
| `public` class in a non-exported package | Not accessible from other modules |
| `exports` vs `opens` | Normal access vs deep reflection |
| `requires transitive` | Readers of my module get the dependency too |
| `requires static` | Compile time only |
| `java.base` | Implicit; all other JDK modules must be required |
| Cycles | `A requires B` and `B requires A` → compile error |
| Same package in two modules | "Split package" → error |
| Automatic module name | From the manifest, else from the jar name (`commons-lang3-3.14.jar` → `commons.lang3`) |
| Named module requiring classpath code | Impossible (unnamed module) |
| `java -m` format | `moduleName/fully.qualified.MainClass` |
| `-p` | `--module-path` (not `-cp`) |
| `provides` | The implementation's package doesn't need to be exported |

## Key takeaways

- A module = packages + **`module-info.java`** with `requires` and `exports`.
- **Strong encapsulation**: non-exported packages are invisible, even with `public` classes.
- `transitive` shares a dependency with your users, `static` makes it compile-only, `opens` allows reflection.
- **Named** (module path + module-info), **automatic** (plain jar on the module path), **unnamed** (classpath).
- **Services**: `uses` + `ServiceLoader` in the consumer, `provides … with` in the provider.
- Tools: `jdeps` (analyze), `jlink` (custom runtime), `--describe-module`.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
