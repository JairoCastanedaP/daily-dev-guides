# Running Containers

> **In one sentence:** `docker run` creates and starts a container from an image; options go **before the image** (`-d`, `--name`, `-p HOST:CONTAINER`, `-e`, limits, restart policy), and you operate it with **`ps`, `logs`, `exec`, `inspect`, `stop` and `rm`**, remembering that **inside a container `localhost` is the container itself**.

## 1. Anatomy of `docker run`

![A docker run command split into its options: -d runs in the background, --name gives a fixed name, -p publishes host port 8080 to container port 8080, -e sets the Spring profile, --memory and --cpus set limits, --restart sets a restart policy, and the last argument is the image](run-anatomy.svg)

```bash
docker run -d --name shop \
  -p 8080:8080 \
  -e SPRING_PROFILES_ACTIVE=prod \
  --memory 1g --cpus 1 \
  --restart unless-stopped \
  ghcr.io/acme/shop:1.4.0

docker run --rm -it eclipse-temurin:21-jre java -version   # one-off, interactive, auto-removed
docker run --env-file ./shop.env shop:1.4.0               # many variables from a file
```

| Option | Meaning |
| --- | --- |
| `-d` | Detached (background) |
| `-it` | Interactive + terminal (for shells) |
| `--rm` | Remove when it exits |
| `--name` | A fixed name |
| `-p 8081:8080` | Host port 8081 → container port 8080 |
| `-e`, `--env-file` | Environment variables |
| `--memory`, `--cpus` | cgroup limits |
| `--restart no / on-failure / unless-stopped / always` | Restart policy |

## 2. Ports and "localhost"

![Two containers both listen on port 8080 inside; they are published on host ports 8081 and 8082 with -p, so the browser reaches each one through a different host port; inside a container, localhost refers to the container itself](ports.svg)

```bash
docker run -d --name shop-a -p 8081:8080 shop:1.4.0
docker run -d --name shop-b -p 8082:8080 shop:1.4.0
docker port shop-a                       # 8080/tcp -> 0.0.0.0:8081
docker run -p 127.0.0.1:8081:8080 …      # only reachable from this machine
```

> ⚠️ "Bind for 0.0.0.0:8080 failed: port is already allocated" → another process or container already uses **that host port**. Pick another host port; the container port can stay 8080.

## 3. Operating containers

```bash
docker ps                      # running
docker ps -a                   # all, including exited
docker logs -f --tail 100 shop # follow the last 100 lines
docker exec -it shop sh        # a shell inside the RUNNING container
docker exec shop env           # its environment variables
docker inspect shop            # everything (JSON): IP, mounts, state, exit code
docker stats                   # live CPU / memory per container
docker stop shop               # SIGTERM, then SIGKILL after 10 s (-t 30 for more)
docker start shop              # start the same container again
docker rm shop                 # remove (must be stopped, or use -f)
docker container prune         # remove all stopped containers
```

## 4. The life of a container

![A container is created, then started and running; it can be paused and unpaused, stopped, killed or crash into the exited state, started again, and finally removed with rm, or rm -f while running](lifecycle.svg)

| Exit code | Usually means |
| --- | --- |
| `0` | Finished OK |
| `1` | The app failed (read the logs) |
| `137` | Killed (SIGKILL): `docker kill`, or **out of memory** (`OOMKilled: true`) |
| `143` | SIGTERM: a normal `docker stop` |

## 5. "It stops right after starting"

```widget
{ "type": "flow", "src": "exits-flow.json" }
```

```bash
docker ps -a --filter name=shop
docker logs shop
docker inspect -f '{{.State.ExitCode}} {{.State.OOMKilled}}' shop
docker run --rm -it --entrypoint sh shop:1.4.0      # explore the image
```

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| Options after the image name | `docker run [options] IMAGE [app args]` |
| `-p 8080` thinking it maps 8080→8080 | `-p 8080:8080` (with one number, the host port is random) |
| DB URL with `localhost` inside the container | `host.docker.internal` or the container name |
| `docker run` again to "enter" a container | `docker exec -it shop sh` |
| Writing logs to files inside the container | Log to **stdout**; read with `docker logs` |
| Hundreds of exited containers | `--rm` for one-offs, `docker container prune` |

## Key takeaways

- `docker run [options] IMAGE [args]`: **options first**.
- `-p HOST:CONTAINER`; host ports must be unique, container ports don't.
- **`localhost` inside = the container itself.**
- `ps -a`, `logs`, `exec`, `inspect`: your debugging kit.
- Exit **137** = killed (often memory), **143** = normal stop.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
