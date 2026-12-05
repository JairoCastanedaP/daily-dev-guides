# Images & Layers

> **In one sentence:** an **image** is a read-only template made of **layers** (one per `RUN`/`COPY`/`ADD`), identified by a **digest**; containers add a thin **writable layer** on top, the **build cache** reuses unchanged layers, and **tags** are just movable labels.

## 1. Image vs. container

| | Image | Container |
| --- | --- | --- |
| What | A read-only template | A running (or stopped) instance |
| Java analogy | A class | An object |
| Created with | `docker build` / `docker pull` | `docker run` / `docker create` |
| Listed with | `docker images` | `docker ps -a` |

## 2. Layers

![The image shop:1.4.0 has three read-only layers, base, JRE and the jar; two containers run from it, each with its own thin writable layer; the image billing:2.0 reuses the same base and JRE layers, so they are stored once](layers.svg)

```bash
docker history shop:1.4.0            # each layer, the instruction that created it, its size
docker image inspect shop:1.4.0 --format '{{json .RootFS.Layers}}'
docker system df                     # disk used by images, containers, volumes, cache
```

- Only **`RUN`, `COPY` and `ADD`** create filesystem layers; `ENV`, `EXPOSE`, `CMD`… add metadata.
- A container writes into its **writable layer** (copy-on-write). Remove the container → those files are **gone**. Data to keep → a **volume**.
- Deleting a file in a later layer **does not shrink** the image: it's still in the earlier layer.

```dockerfile
# ✗ 3 layers; the zip stays in the image forever
RUN curl -O https://example.com/tool.zip
RUN unzip tool.zip
RUN rm tool.zip
# ✓ 1 layer; download, use and clean up together
RUN curl -O https://example.com/tool.zip && unzip tool.zip && rm tool.zip
```

## 3. The build cache

![After changing one Java file, a Dockerfile that copies everything before mvn package rebuilds and downloads all dependencies in about three minutes; copying pom.xml and resolving dependencies first keeps them cached, so only the code layers rebuild in about twenty seconds](build-cache.svg)

Docker reuses a layer if the **instruction** and its **inputs** (for `COPY`, the files' contents) are unchanged **and** every previous layer was reused. The first miss rebuilds **everything after it**.

```dockerfile
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline      # cached until pom.xml changes
COPY src ./src
RUN mvn -q -o package -DskipTests     # rebuilt when code changes
```

```bash
docker build -t shop:dev .            # "CACHED" lines in the output
docker build --no-cache -t shop:dev . # force a full rebuild
docker builder prune                  # free the cache
```

> 💡 Add a **`.dockerignore`** (`target/`, `.git/`, `*.log`, `.idea/`) so irrelevant files don't break the cache or bloat the build context.

## 4. Names, tags and digests

![An image reference has a registry, a namespace, a repository, a tag and an optional digest; a tag such as latest can point to a different image on Friday than on Monday, while a digest always identifies exactly the same content](image-name.svg)

```bash
docker tag shop:dev ghcr.io/acme/shop:1.4.0
docker tag shop:dev ghcr.io/acme/shop:1.4.0-3f9a2c1      # version + commit
docker push ghcr.io/acme/shop:1.4.0
docker images --digests
docker pull ghcr.io/acme/shop@sha256:9f2c…               # exactly that content
```

| Tagging strategy | Use |
| --- | --- |
| `1.4.0`, `1.4.0-3f9a2c1` | Releases: reproducible, traceable to a commit |
| `main`, `dev` | Moving tags for "latest build of a branch" |
| `latest` | Convenience only; **never** in production manifests |
| `@sha256:…` | Pin in production: the bytes can't change |

## 5. How a pull works

```widget
{ "type": "flow", "src": "pull-flow.json" }
```

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| `FROM openjdk:latest` | An exact, maintained tag: `eclipse-temurin:21-jre` |
| `COPY . .` before resolving dependencies | `COPY pom.xml` → `go-offline` → `COPY src` |
| Storing data in the container's writable layer | A **volume** |
| `rm` in a separate `RUN` to "make it smaller" | Same `RUN`, or a multi-stage build |
| No `.dockerignore` | Exclude `target/`, `.git/`, secrets |
| Deploying `latest` | Version tags; digests in production |

## Key takeaways

- Image = **read-only layers**; container = image + **writable layer**.
- `RUN`/`COPY`/`ADD` create layers; same layer in many images → stored **once**.
- Cache: the first changed instruction rebuilds **everything after it** → stable first, code last.
- `registry/namespace/repo:tag@digest`: **tags move**, **digests don't**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
