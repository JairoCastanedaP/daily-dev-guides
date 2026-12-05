# Dockerfiles for Java

> **In one sentence:** a good Dockerfile for Spring Boot starts **`FROM` a JRE image**, copies **only the jar**, runs as a **non-root `USER`**, and starts Java with **`ENTRYPOINT` in exec form** so it receives `SIGTERM`; a **multi-stage build** compiles inside Docker and ships only what's needed.

## 1. The minimal Dockerfile, line by line

![An eight-line Dockerfile with each instruction explained: FROM a JRE base image, WORKDIR, RUN to create a user, COPY the jar, ENV for JVM options, EXPOSE as documentation, USER to drop root and ENTRYPOINT in exec form](dockerfile-anatomy.svg)

```dockerfile
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd -r -u 1001 app
COPY target/shop.jar app.jar
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
EXPOSE 8080
USER app
ENTRYPOINT ["java", "-jar", "app.jar"]
```

```bash
./mvnw -q package -DskipTests        # creates target/shop.jar
docker build -t shop:dev .
docker run --rm -p 8080:8080 shop:dev
curl localhost:8080/actuator/health
```

| Instruction | When it runs | Notes |
| --- | --- | --- |
| `FROM` | build | Base image; pin a version |
| `RUN` | build | Install / prepare; creates a layer |
| `COPY` / `ADD` | build | Prefer `COPY`; `ADD` also unpacks archives and downloads URLs |
| `ENV` / `ARG` | both / build | `ENV` stays in the image; `ARG` only during build (never secrets!) |
| `USER`, `WORKDIR`, `EXPOSE` | metadata | `EXPOSE` documents, `-p` publishes |
| `ENTRYPOINT` / `CMD` | `docker run` | The process and its default arguments |

## 2. The build context and `.dockerignore`

![docker build sends the project folder as the build context; a .dockerignore removes target classes, .git, .idea, logs and the .env secrets file, so only about 47 MB are sent instead of 270 MB and no secrets reach the image](build-context.svg)

```gitignore
# .dockerignore
target/*
!target/shop.jar
.git
.idea
*.log
.env
```

## 3. ENTRYPOINT vs. CMD, and why exec form matters

![With the shell form, PID 1 is /bin/sh, which does not forward SIGTERM to java, so Docker kills it after ten seconds with exit 137; with the exec form, java is PID 1, receives SIGTERM and shuts down gracefully with exit 143](exec-vs-shell.svg)

```dockerfile
ENTRYPOINT ["java", "-jar", "app.jar"]     # the fixed command
CMD ["--spring.profiles.active=prod"]      # default arguments, easy to override
```

```bash
docker run shop:dev                                  # java -jar app.jar --spring.profiles.active=prod
docker run shop:dev --spring.profiles.active=dev     # replaces CMD
docker run --entrypoint sh -it shop:dev              # replaces ENTRYPOINT (debugging)
```

> 💡 Need a shell script to prepare things first? End it with **`exec java -jar app.jar`** so Java replaces the shell and becomes PID 1.

```yaml
# application.yml: finish in-flight requests on SIGTERM
server:
  shutdown: graceful
spring:
  lifecycle:
    timeout-per-shutdown-phase: 20s
```

## 4. Build inside Docker: multi-stage

```widget
{ "type": "flow", "src": "multistage-flow.json" }
```

```dockerfile
# ---- build stage ----
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q -o package -DskipTests

# ---- runtime stage ----
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd -r -u 1001 app
COPY --from=build /app/target/*.jar app.jar
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
```

> 💡 Spring Boot can also build an image **without a Dockerfile**: `./mvnw spring-boot:build-image` (Buildpacks). See *Optimizing Java Images*.

## 5. Configuration at runtime, not at build time

```bash
docker run -p 8080:8080 \
  -e SPRING_PROFILES_ACTIVE=prod \
  -e SPRING_DATASOURCE_URL=jdbc:postgresql://db:5432/shop \
  -e JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75" \
  shop:1.4.0
```

Spring Boot maps `SPRING_DATASOURCE_URL` → `spring.datasource.url` automatically (relaxed binding).

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| `FROM openjdk:17` (deprecated) or a JDK to run | `eclipse-temurin:21-jre` (or another maintained JRE) |
| `ENTRYPOINT java -jar app.jar` (shell form) | Exec form `["java", "-jar", "app.jar"]` |
| `COPY . .` with no `.dockerignore` | Copy only what you need; ignore `.env`, `.git` |
| Passwords in `ENV` / `ARG` | Runtime env vars or secrets |
| Running as root | `useradd` + `USER app` |
| One image per environment | One image + `SPRING_PROFILES_ACTIVE` |

## Key takeaways

- `FROM` a **JRE**, `COPY` the **jar**, `USER` non-root, `ENTRYPOINT` in **exec form**.
- `RUN` = build time; `ENTRYPOINT`/`CMD` = run time; `EXPOSE` only documents.
- **`.dockerignore`** keeps the context small and secrets out.
- **Multi-stage**: build with JDK + Maven, ship JRE + jar.
- Configure with **environment variables**, never by rebuilding.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
