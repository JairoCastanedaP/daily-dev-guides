# Optimizar imágenes Java

> **En una frase:** empieza con un **build multi-stage sobre un JRE** (la mayor ganancia), divide el jar en **capas** para que cada versión entregue solo tus clases, valora **jlink** o **Buildpacks/Jib**, y recuerda que una buena imagen también tiene una **JVM bien dimensionada** y un **arranque rápido**.

## 1. Adónde van los megabytes

![Tamaños aproximados de imagen para la misma app Spring Boot: unos 820 MB con una sola etapa de Maven, 470 MB sobre un JDK, 300 MB sobre un JRE con multi-stage, 220 MB sobre un JRE Alpine y 150 MB con un runtime a medida de jlink; el jar en sí pesa unos 45 MB](image-sizes.es.svg)

```bash
docker images shop                      # tamaño total
docker history shop:1.4.0               # tamaño de cada capa
```

| Base | Notas |
| --- | --- |
| `eclipse-temurin:21-jre` | ✅ Opción segura por defecto (Ubuntu, glibc) |
| `eclipse-temurin:21-jre-alpine` | Más pequeña; la libc **musl** puede romper librerías nativas: pruébala |
| `gcr.io/distroless/java21-debian12` | Sin shell ni gestor de paquetes: menos superficie de ataque, más difícil de depurar |
| Runtime jlink sobre `debian:12-slim` | La más pequeña; tú mantienes la lista de módulos |

## 2. Jars por capas

![Copiar el fat jar pone librerías y código en una capa de 45 MB que cambia en cada versión; extraer un jar por capas de Spring Boot crea capas separadas para dependencias, loader, dependencias snapshot y aplicación, así que una versión solo entrega la capa de aplicación de 0,4 MB](layered-jar.es.svg)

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

> 💡 El orden de las líneas `COPY` es la clave: de la capa que **menos** cambia a la que **más** cambia.

## 3. Un runtime a medida con jlink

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

> ⚠️ jdeps puede no ver módulos usados por **reflexión** (`jdk.crypto.ec` para TLS, `java.naming` para JNDI…). Un módulo que falte falla **en ejecución**: corre toda tu suite de tests sobre la imagen final.

## 4. Sin Dockerfile: Buildpacks o Jib

![Un Dockerfile multi-stage da control total; los Buildpacks de Spring Boot construyen una imagen optimizada sin Dockerfile; Jib construye y sube desde Maven o Gradle sin daemon Docker](build-ways.es.svg)

```bash
./mvnw spring-boot:build-image -Dspring-boot.build-image.imageName=ghcr.io/acme/shop:1.4.0
./mvnw compile jib:build -Dimage=ghcr.io/acme/shop:1.4.0     # necesita el jib-maven-plugin
```

## 5. Paso a paso

```widget
{ "type": "flow", "src": "diet-flow.json" }
```

```bash
# Arranque más rápido con Class Data Sharing (JDK 19+), sobre el jar EXTRAÍDO (java -Djarmode=tools -jar app.jar extract)
# 1) ejecución de entrenamiento, una vez, al construir  2) cada arranque usa el archivo
java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh -jar app.jar
java -XX:SharedArchiveFile=app.jsa -jar app.jar
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Entregar Maven y el JDK | Multi-stage, JRE en la etapa final |
| Una sola capa con el fat jar | Extraer el jar por capas |
| Alpine "porque es más pequeña", sin probar | Probar librerías nativas; un JRE con glibc es la opción segura |
| jlink sin correr los tests sobre el resultado | Suite completa de tests sobre la imagen final |
| Optimizar tamaño y olvidar la memoria | `-XX:MaxRAMPercentage` + `--memory` |
| `apt-get install` sin limpiar en el mismo `RUN` | `apt-get install -y --no-install-recommends … && rm -rf /var/lib/apt/lists/*` |

## Puntos clave

- **Multi-stage + JRE** primero: la mayor ganancia, gratis.
- **Jar por capas**: cada versión mueve solo tus clases.
- **jlink** / Alpine / distroless: más pequeñas, pero **prueba los compromisos**.
- **Buildpacks** (sin Dockerfile) y **Jib** (sin daemon) son alternativas sólidas.
- El tamaño es una métrica; el **arranque** (CDS, AOT) y la **memoria** también cuentan.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
