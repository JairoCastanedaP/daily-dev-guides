# Imágenes y capas

> **En una frase:** una **imagen** es una plantilla de solo lectura formada por **capas** (una por `RUN`/`COPY`/`ADD`), identificada por un **digest**; los contenedores añaden encima una fina **capa de escritura**, la **caché de construcción** reutiliza las capas que no cambian y los **tags** son solo etiquetas movibles.

## 1. Imagen vs. contenedor

| | Imagen | Contenedor |
| --- | --- | --- |
| Qué es | Una plantilla de solo lectura | Una instancia en ejecución (o detenida) |
| Analogía Java | Una clase | Un objeto |
| Se crea con | `docker build` / `docker pull` | `docker run` / `docker create` |
| Se lista con | `docker images` | `docker ps -a` |

## 2. Capas

![La imagen shop:1.4.0 tiene tres capas de solo lectura, base, JRE y el jar; dos contenedores corren a partir de ella, cada uno con su propia capa fina de escritura; la imagen billing:2.0 reutiliza las mismas capas base y JRE, así que se guardan una vez](layers.es.svg)

```bash
docker history shop:1.4.0            # cada capa, la instrucción que la creó, su tamaño
docker image inspect shop:1.4.0 --format '{{json .RootFS.Layers}}'
docker system df                     # disco usado por imágenes, contenedores, volúmenes, caché
```

- Solo **`RUN`, `COPY` y `ADD`** crean capas de archivos; `ENV`, `EXPOSE`, `CMD`… añaden metadatos.
- Un contenedor escribe en su **capa de escritura** (copy-on-write). Eliminas el contenedor → esos archivos **desaparecen**. Datos que conservar → un **volumen**.
- Borrar un archivo en una capa posterior **no reduce** la imagen: sigue en la capa anterior.

```dockerfile
# ✗ 3 capas; el zip se queda en la imagen para siempre
RUN curl -O https://example.com/tool.zip
RUN unzip tool.zip
RUN rm tool.zip
# ✓ 1 capa; descargar, usar y limpiar juntos
RUN curl -O https://example.com/tool.zip && unzip tool.zip && rm tool.zip
```

## 3. La caché de construcción

![Tras cambiar un archivo Java, un Dockerfile que copia todo antes de mvn package reconstruye y descarga todas las dependencias en unos tres minutos; copiar pom.xml y resolver dependencias primero las mantiene en caché, así que solo se reconstruyen las capas del código en unos veinte segundos](build-cache.es.svg)

Docker reutiliza una capa si la **instrucción** y sus **entradas** (para `COPY`, el contenido de los archivos) no cambiaron **y** todas las capas anteriores se reutilizaron. El primer fallo reconstruye **todo lo que viene después**.

```dockerfile
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline      # en caché hasta que cambie pom.xml
COPY src ./src
RUN mvn -q -o package -DskipTests     # se reconstruye cuando cambia el código
```

```bash
docker build -t shop:dev .            # líneas "CACHED" en la salida
docker build --no-cache -t shop:dev . # forzar una reconstrucción completa
docker builder prune                  # liberar la caché
```

> 💡 Añade un **`.dockerignore`** (`target/`, `.git/`, `*.log`, `.idea/`) para que archivos irrelevantes no rompan la caché ni inflen el contexto de build.

## 4. Nombres, tags y digests

![Una referencia de imagen tiene registro, namespace, repositorio, tag y un digest opcional; un tag como latest puede apuntar a otra imagen el viernes que el lunes, mientras que un digest siempre identifica exactamente el mismo contenido](image-name.es.svg)

```bash
docker tag shop:dev ghcr.io/acme/shop:1.4.0
docker tag shop:dev ghcr.io/acme/shop:1.4.0-3f9a2c1      # versión + commit
docker push ghcr.io/acme/shop:1.4.0
docker images --digests
docker pull ghcr.io/acme/shop@sha256:9f2c…               # exactamente ese contenido
```

| Estrategia de tags | Uso |
| --- | --- |
| `1.4.0`, `1.4.0-3f9a2c1` | Releases: reproducibles, trazables a un commit |
| `main`, `dev` | Tags movibles para "la última build de una rama" |
| `latest` | Solo por comodidad; **nunca** en manifiestos de producción |
| `@sha256:…` | Fijar en producción: los bytes no pueden cambiar |

## 5. Cómo funciona un pull

```widget
{ "type": "flow", "src": "pull-flow.json" }
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| `FROM openjdk:latest` | Un tag exacto y mantenido: `eclipse-temurin:21-jre` |
| `COPY . .` antes de resolver dependencias | `COPY pom.xml` → `go-offline` → `COPY src` |
| Guardar datos en la capa de escritura del contenedor | Un **volumen** |
| `rm` en un `RUN` aparte "para que pese menos" | El mismo `RUN`, o un build multi-stage |
| Sin `.dockerignore` | Excluye `target/`, `.git/`, secretos |
| Desplegar `latest` | Tags de versión; digests en producción |

## Puntos clave

- Imagen = **capas de solo lectura**; contenedor = imagen + **capa de escritura**.
- `RUN`/`COPY`/`ADD` crean capas; la misma capa en muchas imágenes → se guarda **una vez**.
- Caché: la primera instrucción que cambia reconstruye **todo lo posterior** → lo estable primero, el código al final.
- `registro/namespace/repo:tag@digest`: **los tags se mueven**, **los digests no**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
