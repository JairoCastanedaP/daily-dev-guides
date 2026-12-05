# Dockerfiles para Java

> **En una frase:** un buen Dockerfile para Spring Boot parte **`FROM` una imagen JRE**, copia **solo el jar**, corre con un **`USER` sin root** y arranca Java con **`ENTRYPOINT` en forma exec** para que reciba `SIGTERM`; un **build multi-stage** compila dentro de Docker y entrega solo lo necesario.

## 1. El Dockerfile mínimo, línea a línea

![Un Dockerfile de ocho líneas con cada instrucción explicada: FROM una imagen base con JRE, WORKDIR, RUN para crear un usuario, COPY del jar, ENV para opciones de la JVM, EXPOSE como documentación, USER para dejar root y ENTRYPOINT en forma exec](dockerfile-anatomy.es.svg)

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
./mvnw -q package -DskipTests        # crea target/shop.jar
docker build -t shop:dev .
docker run --rm -p 8080:8080 shop:dev
curl localhost:8080/actuator/health
```

| Instrucción | Cuándo se ejecuta | Notas |
| --- | --- | --- |
| `FROM` | build | Imagen base; fija una versión |
| `RUN` | build | Instalar / preparar; crea una capa |
| `COPY` / `ADD` | build | Prefiere `COPY`; `ADD` también descomprime y descarga URLs |
| `ENV` / `ARG` | ambos / build | `ENV` se queda en la imagen; `ARG` solo durante el build (¡nunca secretos!) |
| `USER`, `WORKDIR`, `EXPOSE` | metadatos | `EXPOSE` documenta, `-p` publica |
| `ENTRYPOINT` / `CMD` | `docker run` | El proceso y sus argumentos por defecto |

## 2. El contexto de build y `.dockerignore`

![docker build envía la carpeta del proyecto como contexto de build; un .dockerignore quita target/classes, .git, .idea, los logs y el archivo de secretos .env, así que solo se envían unos 47 MB en vez de 270 MB y ningún secreto llega a la imagen](build-context.es.svg)

```gitignore
# .dockerignore
target/*
!target/shop.jar
.git
.idea
*.log
.env
```

## 3. ENTRYPOINT vs. CMD, y por qué importa la forma exec

![Con la forma shell, el PID 1 es /bin/sh, que no reenvía SIGTERM a java, así que Docker lo mata a los diez segundos con exit 137; con la forma exec, java es el PID 1, recibe SIGTERM y se apaga ordenadamente con exit 143](exec-vs-shell.es.svg)

```dockerfile
ENTRYPOINT ["java", "-jar", "app.jar"]     # el comando fijo
CMD ["--spring.profiles.active=prod"]      # argumentos por defecto, fáciles de cambiar
```

```bash
docker run shop:dev                                  # java -jar app.jar --spring.profiles.active=prod
docker run shop:dev --spring.profiles.active=dev     # reemplaza CMD
docker run --entrypoint sh -it shop:dev              # reemplaza ENTRYPOINT (depuración)
```

> 💡 ¿Necesitas un script de shell que prepare cosas antes? Termínalo con **`exec java -jar app.jar`** para que Java reemplace al shell y sea el PID 1.

```yaml
# application.yml: terminar las peticiones en curso al recibir SIGTERM
server:
  shutdown: graceful
spring:
  lifecycle:
    timeout-per-shutdown-phase: 20s
```

## 4. Construir dentro de Docker: multi-stage

```widget
{ "type": "flow", "src": "multistage-flow.json" }
```

```dockerfile
# ---- etapa de build ----
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q -o package -DskipTests

# ---- etapa de ejecución ----
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd -r -u 1001 app
COPY --from=build /app/target/*.jar app.jar
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
```

> 💡 Spring Boot también puede construir una imagen **sin Dockerfile**: `./mvnw spring-boot:build-image` (Buildpacks). Ver *Optimizar imágenes Java*.

## 5. Configuración al ejecutar, no al construir

```bash
docker run -p 8080:8080 \
  -e SPRING_PROFILES_ACTIVE=prod \
  -e SPRING_DATASOURCE_URL=jdbc:postgresql://db:5432/shop \
  -e JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75" \
  shop:1.4.0
```

Spring Boot mapea `SPRING_DATASOURCE_URL` → `spring.datasource.url` automáticamente (relaxed binding).

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| `FROM openjdk:17` (obsoleta) o un JDK para ejecutar | `eclipse-temurin:21-jre` (u otro JRE mantenido) |
| `ENTRYPOINT java -jar app.jar` (forma shell) | Forma exec `["java", "-jar", "app.jar"]` |
| `COPY . .` sin `.dockerignore` | Copia solo lo necesario; ignora `.env`, `.git` |
| Contraseñas en `ENV` / `ARG` | Variables de entorno al ejecutar o secretos |
| Ejecutar como root | `useradd` + `USER app` |
| Una imagen por entorno | Una imagen + `SPRING_PROFILES_ACTIVE` |

## Puntos clave

- `FROM` un **JRE**, `COPY` del **jar**, `USER` sin root, `ENTRYPOINT` en **forma exec**.
- `RUN` = al construir; `ENTRYPOINT`/`CMD` = al ejecutar; `EXPOSE` solo documenta.
- **`.dockerignore`** mantiene el contexto pequeño y los secretos fuera.
- **Multi-stage**: construir con JDK + Maven, entregar JRE + jar.
- Configura con **variables de entorno**, nunca reconstruyendo.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
