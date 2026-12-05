# Optimizing Java Images

> **In one sentence:** start with a **multi-stage build on a JRE** (the biggest win), split the jar into **layers** so each release ships only your classes, consider **jlink** or **Buildpacks/Jib**, and remember that a good image also has a **well-sized JVM** and a **fast startup**.

## 1. Where the megabytes go

![Approximate image sizes for the same Spring Boot app: about 820 MB with a single Maven stage, 470 MB on a JDK, 300 MB on a JRE with a multi-stage build, 220 MB on an Alpine JRE and 150 MB with a jlink custom runtime; the jar itself is about 45 MB](image-sizes.svg)

```bash
docker images shop                      # total size
docker history shop:1.4.0               # size of each layer
```

| Base | Notes |
| --- | --- |
| `eclipse-temurin:21-jre` | ✅ Safe default (Ubuntu, glibc) |
| `eclipse-temurin:21-jre-alpine` | Smaller; **musl** libc can break native libraries: test it |
| `gcr.io/distroless/java21-debian12` | No shell, no package manager: smaller attack surface, harder to debug |
| jlink custom runtime on `debian:12-slim` | Smallest; you maintain the module list |

## 2. Layered jars

![Copying the fat jar puts libraries and code in one 45 MB layer that changes every release; extracting a Spring Boot layered jar creates separate layers for dependencies, loader, snapshot dependencies and application, so a release only ships the 0.4 MB application layer](layered-jar.svg)

```dockerfile
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q -o package -DskipTests \
 && java -Djarmode=tools -jar target/*.jar extract --layers --launcher --destination extracted

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd -r -u 1001 app
COPY --from=build /app/extracted/dependencies/ ./
COPY --from=build /app/extracted/spring-boot-loader/ ./
COPY --from=build /app/extracted/snapshot-dependencies/ ./
COPY --from=build /app/extracted/application/ ./
USER app
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "org.springframework.boot.loader.launch.JarLauncher"]
```

> 💡 The order of the `COPY` lines is the point: from the layer that changes **least** to the one that changes **most**.

## 3. A custom runtime with jlink

```dockerfile
FROM eclipse-temurin:21-jdk AS jre
COPY --from=build /app/target/shop.jar /shop.jar
RUN MODULES=$(jdeps --ignore-missing-deps -q --multi-release 21 --print-module-deps /shop.jar) \
 && jlink --add-modules "$MODULES,jdk.crypto.ec" --strip-debug --no-man-pages \
          --no-header-files --compress=zip-6 --output /jre

FROM debian:12-slim
COPY --from=jre /jre /opt/jre
COPY --from=build /app/target/shop.jar /app/shop.jar
ENTRYPOINT ["/opt/jre/bin/java", "-jar", "/app/shop.jar"]
```

> ⚠️ jdeps can miss modules used by **reflection** (`jdk.crypto.ec` for TLS, `java.naming` for JNDI…). A missing module fails **at runtime**: run your full test suite on the final image.

## 4. Without a Dockerfile: Buildpacks or Jib

![A multi-stage Dockerfile gives full control; Spring Boot Buildpacks build an optimized image without a Dockerfile; Jib builds and pushes from Maven or Gradle without a Docker daemon](build-ways.svg)

```bash
./mvnw spring-boot:build-image -Dspring-boot.build-image.imageName=ghcr.io/acme/shop:1.4.0
./mvnw compile jib:build -Dimage=ghcr.io/acme/shop:1.4.0     # needs the jib-maven-plugin
```

## 5. Step by step

```widget
{ "type": "flow", "src": "diet-flow.json" }
```

```bash
# Faster startup with Class Data Sharing (JDK 19+), on the EXTRACTED jar (java -Djarmode=tools -jar app.jar extract)
# 1) training run, once, at build time  2) every start uses the archive
java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh -jar app.jar
java -XX:SharedArchiveFile=app.jsa -jar app.jar
```

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| Shipping Maven and the JDK | Multi-stage, JRE in the final stage |
| One fat-jar layer | Extract the layered jar |
| Alpine "because it's smaller", untested | Test native libs; glibc-based JRE is the safe default |
| jlink without running the tests on the result | Full test suite on the final image |
| Optimizing size and forgetting memory | `-XX:MaxRAMPercentage` + `--memory` |
| `apt-get install` without cleaning in the same `RUN` | `apt-get install -y --no-install-recommends … && rm -rf /var/lib/apt/lists/*` |

## Key takeaways

- **Multi-stage + JRE** first: the biggest win for free.
- **Layered jar**: each release moves only your classes.
- **jlink** / Alpine / distroless: smaller, but **test the trade-offs**.
- **Buildpacks** (no Dockerfile) and **Jib** (no daemon) are solid alternatives.
- Size is one metric; **startup** (CDS, AOT) and **memory** matter too.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
