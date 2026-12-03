# History & What Is Java

> **In one sentence:** Java is a general-purpose, object-oriented, statically typed language whose code is compiled to **bytecode** and runs on a **Java Virtual Machine (JVM)**, so the same program works on any operating system.

## A short history

![Java timeline from the Green Project in 1991 to Java 25 LTS](timeline.svg)

- **1991 – The Green Project.** At **Sun Microsystems**, a team led by **James Gosling** started a language for consumer devices (set-top boxes). It was first called **Oak**, after a tree outside Gosling's office.
- **1995 – Java 1.0.** Renamed **Java** (after the coffee) and launched with the promise **"Write once, run anywhere" (WORA)**. Browsers ran Java *applets*, which made it famous.
- **1998–2006 – Editions.** Java splits into **J2SE** (standard), **J2EE** (enterprise: servlets, EJB) and **J2ME** (mobile). In 2006 Sun released Java as open source: **OpenJDK**.
- **2010 – Oracle.** Oracle acquires Sun and becomes the steward of Java.
- **2014 – Java 8.** The biggest change in years: **lambdas, streams** and the new **date/time API**. Many companies still run it.
- **2017 – Java 9** brings **modules**, and from **Java 10 (2018)** there is a new version **every six months** (March and September).
- **2018 – Jakarta EE.** Java EE moves to the Eclipse Foundation and is renamed **Jakarta EE** (later, `javax.*` packages become `jakarta.*`).
- **LTS versions:** every two years one release gets **Long-Term Support**: **8, 11, 17, 21 and 25** (September 2025). Companies usually move from LTS to LTS.

> At the time of writing (December 2026), the latest release is **Java 27** and the latest LTS is **Java 25**. The OCP exam in this guide covers **Java 21**.

## Main characteristics

| Characteristic | What it means |
| --- | --- |
| **Platform independent** | Code compiles to bytecode, and any JVM (Windows, Linux, macOS) runs it. |
| **Object-oriented** | Everything lives inside classes; you model the world with objects. |
| **Statically and strongly typed** | Types are checked at compile time, so many errors appear before running. |
| **Automatic memory management** | The **garbage collector** frees objects you no longer use. No `free()` like in C. |
| **Robust and secure** | No pointer arithmetic, bounds checking on arrays, bytecode verification. |
| **Multithreaded** | Concurrency is built in, from `Thread` to virtual threads. |
| **Backward compatible** | Code written for Java 8 usually still runs on Java 25. |
| **Huge ecosystem** | Spring, Hibernate, Kafka, Maven, Android, big data tools… |

## JDK, JRE and JVM

![The JDK contains the JRE, which contains the JVM](jdk-jre-jvm.svg)

- **JVM (Java Virtual Machine):** the engine that **loads, verifies and executes** bytecode. It includes the **JIT compiler** and the **garbage collector**. There is a different JVM for each operating system, which is why your bytecode does not need to change.
- **JRE (Java Runtime Environment):** the JVM **plus the standard class libraries** (`java.lang`, `java.util`…). Enough to **run** programs.
- **JDK (Java Development Kit):** the JRE **plus development tools**: `javac` (compiler), `java` (launcher), `jar`, `javadoc`, `jshell`, `jlink`, `javap`… Needed to **develop**.

> Since Java 11, vendors no longer ship a separate JRE download. You install a JDK, and with `jlink` you can build a small custom runtime with only the modules your app needs.

## From source code to a running program

```widget
{ "type": "flow", "src": "run-flow.json" }
```

### Hello World, classic style

```java
public class Hello {                               // 1. a public class, same name as the file Hello.java
    public static void main(String[] args) {       // 2. the entry point the JVM looks for
        System.out.println("Hello, Java!");        // 3. print a line to the console
    }
}
```

```bash
javac Hello.java      # compiles → Hello.class (bytecode)
java Hello            # starts a JVM and runs the class
javap -c Hello        # shows the bytecode instructions
```

Each word of `main` has a reason:

| Part | Why |
| --- | --- |
| `public` | The JVM must be able to call it from outside the class. |
| `static` | It runs without creating an object of the class. |
| `void` | It returns nothing; to return an exit code use `System.exit(n)`. |
| `String[] args` | The command-line arguments (`String... args` is also valid). |

### Modern shortcuts

```bash
java Hello.java       # Java 11+: compiles in memory and runs a single source file
jshell                # Java 9+: an interactive console to try code line by line
```

Since **Java 25**, small programs can use **compact source files** and **instance main methods**:

```java
void main() {
    IO.println("Hello, Java!");
}
```

> For the **OCP 21** exam, focus on the classic `public static void main(String[] args)` form.

## Distributions (who builds the JDK?)

OpenJDK is the open-source reference implementation. Several vendors build and support it:

| Distribution | Vendor | Notes |
| --- | --- | --- |
| **Oracle JDK** | Oracle | Commercial support; free terms depend on the version. |
| **Oracle OpenJDK builds** | Oracle | Free, but updated only for six months per version. |
| **Eclipse Temurin** | Adoptium (Eclipse) | Very popular free choice. |
| **Amazon Corretto** | Amazon | Free, long-term updates, used in AWS. |
| **Azul Zulu** | Azul | Free builds and commercial support. |
| **Microsoft Build of OpenJDK** | Microsoft | Used in Azure. |
| **GraalVM** | Oracle | Can compile to **native images** (fast startup). |

## The Java platforms

- **Java SE (Standard Edition):** the language and core libraries. **This is what the OCP exam covers.**
- **Jakarta EE (formerly Java EE / J2EE):** specifications for enterprise apps: Servlets, JPA, CDI, JAX-RS. Implemented by servers like **WebLogic**, WildFly, Payara and Open Liberty. Spring Boot uses many of these specs.
- **Java ME (Micro Edition):** for small devices; rarely used today.

## Common misconceptions

1. **"Java and JavaScript are related."** No. They only share part of the name (a 1995 marketing decision).
2. **"Java is interpreted, so it is slow."** The JVM interprets bytecode at first, but the **JIT compiler** turns hot code into optimized machine code. Long-running Java apps are very fast.
3. **"The JVM only runs Java."** It also runs **Kotlin, Scala, Groovy and Clojure**, because they compile to bytecode too.
4. **"Java is dead."** It is one of the most used languages in enterprise backends, with a new release every six months.

## Key takeaways

- Created by **James Gosling** at **Sun** (1995); owned by **Oracle** since 2010.
- **Source (`.java`) → `javac` → bytecode (`.class`) → JVM → machine code.**
- **JDK ⊃ JRE ⊃ JVM**: develop with the JDK, run with the JVM.
- A new version every **six months**; **LTS** every two years: 8, 11, 17, 21, 25.
- **Java SE** is the language; **Jakarta EE** is the enterprise specification set.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
