# Historia y qué es Java

> **En una frase:** Java es un lenguaje de propósito general, orientado a objetos y de tipado estático, cuyo código se compila a **bytecode** y se ejecuta en una **Máquina Virtual de Java (JVM)**, así que el mismo programa funciona en cualquier sistema operativo.

## Un poco de historia

![Línea de tiempo de Java desde el Green Project en 1991 hasta Java 25 LTS](timeline.es.svg)

- **1991 – El Green Project.** En **Sun Microsystems**, un equipo liderado por **James Gosling** creó un lenguaje para dispositivos electrónicos (decodificadores de TV). Primero se llamó **Oak**, por un roble que había fuera de la oficina de Gosling.
- **1995 – Java 1.0.** Se renombra **Java** (por el café) y se lanza con la promesa **"Write once, run anywhere" (WORA)**: escríbelo una vez y ejecútalo en cualquier lugar. Los navegadores ejecutaban *applets* de Java, y eso lo hizo famoso.
- **1998–2006 – Ediciones.** Java se divide en **J2SE** (estándar), **J2EE** (empresarial: servlets, EJB) y **J2ME** (móviles). En 2006 Sun libera Java como código abierto: **OpenJDK**.
- **2010 – Oracle.** Oracle compra Sun y pasa a ser el responsable de Java.
- **2014 – Java 8.** El cambio más grande en años: **lambdas, streams** y la nueva **API de fechas**. Muchas empresas todavía lo usan.
- **2017 – Java 9** trae los **módulos**, y desde **Java 10 (2018)** sale una versión nueva **cada seis meses** (marzo y septiembre).
- **2018 – Jakarta EE.** Java EE pasa a la Eclipse Foundation y se renombra **Jakarta EE** (luego los paquetes `javax.*` pasan a ser `jakarta.*`).
- **Versiones LTS:** cada dos años una versión recibe **soporte a largo plazo**: **8, 11, 17, 21 y 25** (septiembre de 2025). Las empresas suelen saltar de una LTS a la siguiente.

> Al momento de escribir esto (diciembre de 2026), la versión más reciente es **Java 27** y la última LTS es **Java 25**. El examen OCP de esta guía cubre **Java 21**.

## Características principales

| Característica | Qué significa |
| --- | --- |
| **Independiente de la plataforma** | El código se compila a bytecode y cualquier JVM (Windows, Linux, macOS) lo ejecuta. |
| **Orientado a objetos** | Todo vive dentro de clases; modelas el mundo con objetos. |
| **Tipado estático y fuerte** | Los tipos se verifican al compilar, así muchos errores aparecen antes de ejecutar. |
| **Manejo automático de memoria** | El **garbage collector** libera los objetos que ya no usas. No hay `free()` como en C. |
| **Robusto y seguro** | Sin aritmética de punteros, validación de límites en arrays, verificación de bytecode. |
| **Multihilo** | La concurrencia viene incluida, desde `Thread` hasta los virtual threads. |
| **Compatible hacia atrás** | El código escrito para Java 8 normalmente sigue funcionando en Java 25. |
| **Ecosistema enorme** | Spring, Hibernate, Kafka, Maven, Android, herramientas de big data… |

## JDK, JRE y JVM

![El JDK contiene al JRE, que contiene a la JVM](jdk-jre-jvm.es.svg)

- **JVM (Java Virtual Machine):** el motor que **carga, verifica y ejecuta** el bytecode. Incluye el **compilador JIT** y el **garbage collector**. Hay una JVM distinta para cada sistema operativo, por eso tu bytecode no necesita cambiar.
- **JRE (Java Runtime Environment):** la JVM **más las librerías estándar** (`java.lang`, `java.util`…). Suficiente para **ejecutar** programas.
- **JDK (Java Development Kit):** el JRE **más las herramientas de desarrollo**: `javac` (compilador), `java` (lanzador), `jar`, `javadoc`, `jshell`, `jlink`, `javap`… Necesario para **desarrollar**.

> Desde Java 11 los proveedores ya no publican un JRE por separado. Instalas un JDK y, con `jlink`, puedes construir un runtime pequeño solo con los módulos que necesita tu aplicación.

## Del código fuente a un programa en ejecución

```widget
{ "type": "flow", "src": "run-flow.json" }
```

### Hola Mundo, estilo clásico

```java
public class Hello {                               // 1. una clase pública, con el mismo nombre del archivo Hello.java
    public static void main(String[] args) {       // 2. el punto de entrada que busca la JVM
        System.out.println("Hello, Java!");        // 3. imprime una línea en la consola
    }
}
```

```bash
javac Hello.java      # compila → Hello.class (bytecode)
java Hello            # arranca una JVM y ejecuta la clase
javap -c Hello        # muestra las instrucciones de bytecode
```

Cada palabra de `main` tiene una razón:

| Parte | Por qué |
| --- | --- |
| `public` | La JVM debe poder llamarlo desde fuera de la clase. |
| `static` | Se ejecuta sin crear un objeto de la clase. |
| `void` | No devuelve nada; para devolver un código de salida se usa `System.exit(n)`. |
| `String[] args` | Los argumentos de la línea de comandos (`String... args` también es válido). |

### Atajos modernos

```bash
java Hello.java       # Java 11+: compila en memoria y ejecuta un solo archivo fuente
jshell                # Java 9+: una consola interactiva para probar código línea por línea
```

Desde **Java 25**, los programas pequeños pueden usar **archivos fuente compactos** y **métodos main de instancia**:

```java
void main() {
    IO.println("Hello, Java!");
}
```

> Para el examen **OCP 21**, enfócate en la forma clásica `public static void main(String[] args)`.

## Distribuciones (¿quién construye el JDK?)

OpenJDK es la implementación de referencia de código abierto. Varios proveedores la compilan y le dan soporte:

| Distribución | Proveedor | Notas |
| --- | --- | --- |
| **Oracle JDK** | Oracle | Soporte comercial; las condiciones de uso gratuito dependen de la versión. |
| **Builds de Oracle OpenJDK** | Oracle | Gratis, pero solo se actualizan seis meses por versión. |
| **Eclipse Temurin** | Adoptium (Eclipse) | Opción gratuita muy popular. |
| **Amazon Corretto** | Amazon | Gratis, con actualizaciones de largo plazo; usado en AWS. |
| **Azul Zulu** | Azul | Builds gratuitos y soporte comercial. |
| **Microsoft Build of OpenJDK** | Microsoft | Usado en Azure. |
| **GraalVM** | Oracle | Puede compilar a **imágenes nativas** (arranque muy rápido). |

## Las plataformas Java

- **Java SE (Standard Edition):** el lenguaje y las librerías base. **Es lo que cubre el examen OCP.**
- **Jakarta EE (antes Java EE / J2EE):** especificaciones para aplicaciones empresariales: Servlets, JPA, CDI, JAX-RS. Las implementan servidores como **WebLogic**, WildFly, Payara y Open Liberty. Spring Boot usa muchas de estas especificaciones.
- **Java ME (Micro Edition):** para dispositivos pequeños; hoy se usa poco.

## Ideas equivocadas comunes

1. **"Java y JavaScript están relacionados."** No. Solo comparten parte del nombre (una decisión de marketing de 1995).
2. **"Java es interpretado, así que es lento."** La JVM interpreta el bytecode al principio, pero el **compilador JIT** convierte el código más usado en código máquina optimizado. Las apps Java de larga duración son muy rápidas.
3. **"La JVM solo ejecuta Java."** También ejecuta **Kotlin, Scala, Groovy y Clojure**, porque también compilan a bytecode.
4. **"Java está muerto."** Es uno de los lenguajes más usados en backends empresariales, con una versión nueva cada seis meses.

## Puntos clave

- Creado por **James Gosling** en **Sun** (1995); propiedad de **Oracle** desde 2010.
- **Código fuente (`.java`) → `javac` → bytecode (`.class`) → JVM → código máquina.**
- **JDK ⊃ JRE ⊃ JVM**: desarrollas con el JDK, ejecutas con la JVM.
- Una versión nueva cada **seis meses**; una **LTS** cada dos años: 8, 11, 17, 21, 25.
- **Java SE** es el lenguaje; **Jakarta EE** es el conjunto de especificaciones empresariales.

## Vocabulario

Las palabras están en inglés para que sigas practicando: intenta recordar su significado antes de voltear la tarjeta.

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
