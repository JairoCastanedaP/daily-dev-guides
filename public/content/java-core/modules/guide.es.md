# Módulos (JPMS)

> **En una frase:** un **módulo** (Java 9+) es un grupo con nombre de paquetes con un `module-info.java` que declara lo que **requiere** y lo que **exporta**; los paquetes que no se exportan son **invisibles** para otros módulos, incluso sus clases `public`. Eso es **encapsulamiento fuerte**, además de dependencias confiables y runtimes más pequeños con `jlink`.

**Cobertura OCP 1Z0-830:** directivas de `module-info.java` (`requires`, `requires transitive`, `requires static`, `exports`, `exports … to`, `opens`, `uses`, `provides … with`), módulos con nombre / automáticos / sin nombre, el module path, compilar y ejecutar código modular, servicios con `ServiceLoader`, `jdeps` y `jlink`.

## 1. El problema que resuelven los módulos

Antes de Java 9, **`public` significaba público para todo el mundo**. Una clase en `com.shop.orders.internal` la podía usar cualquier jar del classpath, así que "internal" era solo un deseo. Y el classpath no sabía qué jars dependían de cuáles: un jar faltante se descubría en ejecución con `NoClassDefFoundError`.

![El módulo shop.app requiere shop.orders; el paquete exportado com.shop.orders.api es accesible, el paquete internal está bloqueado; java.base se requiere implícitamente](module-graph.es.svg)

## 2. module-info.java

![Cada directiva de un archivo module-info.java con su explicación: requires, requires transitive, requires static, exports, exports to, opens, uses y provides with](module-info.es.svg)

| Directiva | Significado |
| --- | --- |
| `requires M;` | Necesito el módulo M (al compilar y en ejecución) |
| `requires transitive M;` | …y cada módulo que me requiera también puede leer M |
| `requires static M;` | Necesario solo al compilar (opcional en ejecución) |
| `exports p;` | Otros módulos pueden usar los tipos **public** del paquete p |
| `exports p to M1, M2;` | Solo esos módulos pueden (exportación calificada) |
| `opens p;` | Permite **reflexión profunda** en ejecución (campos privados): Jackson, JPA |
| `open module M { }` | Abre **todos** los paquetes |
| `uses S;` | Este módulo busca implementaciones del servicio S |
| `provides S with Impl;` | Este módulo ofrece Impl como implementación de S |

> `java.base` lo requiere **implícitamente** cada módulo. Cualquier otro módulo del JDK (`java.sql`, `java.net.http`, `java.logging`…) debe requerirse.

## 3. Compilar y ejecutar

```bash
# Estructura: src/com.shop.orders/module-info.java + src/com.shop.orders/com/shop/orders/...
javac -d out --module-source-path src --module com.shop.orders,com.shop.app

java --module-path out --module com.shop.app/com.shop.app.Main
java -p out -m com.shop.app/com.shop.app.Main          # opciones cortas

java --list-modules                                    # módulos del JDK
java --describe-module java.sql                         # qué requiere/exporta un módulo
jar --describe-module --file orders.jar                 # (-d) lo mismo, para un jar
jdeps --module-path out -s orders.jar                   # resumen de dependencias
jlink --module-path out --add-modules com.shop.app --output myruntime   # runtime a medida
```

## 4. Tres tipos de módulos

| Tipo | Cómo aparece | Nombre | Exporta | Puede leer |
| --- | --- | --- | --- | --- |
| **Con nombre** | Jar con `module-info.class` en el **module path** | Del `module-info` | Solo lo que declara | Lo que `requires` |
| **Automático** | Jar normal (sin module-info) en el **module path** | `Automatic-Module-Name` en el manifest, o derivado del nombre del archivo | **Todo** | Todos los módulos |
| **Sin nombre** | Todo lo que está en el **classpath** | Ninguno | Todo (para otro código del classpath) | Todos los módulos |

> Los módulos con nombre **no pueden** requerir el módulo sin nombre (no tiene nombre). Los módulos automáticos son el puente para una migración gradual.

## 5. Servicios: plug-ins sin acoplamiento

```widget
{ "type": "flow", "src": "services-flow.json" }
```

```java
// En shop.orders (el consumidor): module-info tiene  uses com.shop.orders.spi.TaxRule;
ServiceLoader<TaxRule> rules = ServiceLoader.load(TaxRule.class);
for (TaxRule rule : rules) { total = rule.apply(total); }
rules.stream().map(ServiceLoader.Provider::get).toList();       // o como stream

// En shop.tax.eu (un proveedor): module-info tiene
//   requires shop.orders;
//   provides com.shop.orders.spi.TaxRule with com.shop.tax.eu.VatRule;
```

Las piezas: una **interfaz de servicio** (`TaxRule`), **proveedores** (implementaciones), y el **consumidor** que usa `ServiceLoader`.

## 🎯 Trampas del examen OCP

| Trampa | Recuerda |
| --- | --- |
| Clase `public` en un paquete no exportado | No es accesible desde otros módulos |
| `exports` vs `opens` | Acceso normal vs reflexión profunda |
| `requires transitive` | Quienes leen mi módulo también reciben la dependencia |
| `requires static` | Solo al compilar |
| `java.base` | Implícito; todos los demás módulos del JDK deben requerirse |
| Ciclos | `A requires B` y `B requires A` → error de compilación |
| El mismo paquete en dos módulos | "Paquete dividido" → error |
| Nombre de un módulo automático | Del manifest, si no del nombre del jar (`commons-lang3-3.14.jar` → `commons.lang3`) |
| Módulo con nombre que requiere código del classpath | Imposible (módulo sin nombre) |
| Formato de `java -m` | `nombreModulo/clase.Main.completa` |
| `-p` | `--module-path` (no `-cp`) |
| `provides` | El paquete de la implementación no necesita exportarse |

## Puntos clave

- Un módulo = paquetes + **`module-info.java`** con `requires` y `exports`.
- **Encapsulamiento fuerte**: los paquetes no exportados son invisibles, incluso con clases `public`.
- `transitive` comparte una dependencia con tus usuarios, `static` la deja solo para compilar, `opens` permite reflexión.
- **Con nombre** (module path + module-info), **automático** (jar normal en el module path), **sin nombre** (classpath).
- **Servicios**: `uses` + `ServiceLoader` en el consumidor, `provides … with` en el proveedor.
- Herramientas: `jdeps` (analizar), `jlink` (runtime a medida), `--describe-module`.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
