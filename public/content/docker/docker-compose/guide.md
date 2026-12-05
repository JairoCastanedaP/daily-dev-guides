# Docker Compose

> **In one sentence:** Compose describes your whole local stack (app, database, broker, cache) in **one `compose.yaml`**; `docker compose up -d` creates a **network** where services reach each other **by service name**, the **volumes**, and starts everything in order, waiting for **health checks** when you ask it to.

## 1. A compose.yaml for a Spring Boot app

![An annotated compose.yaml with two services: shop is built from the Dockerfile, publishes port 8080, reaches the database by the service name db and waits until db is healthy; db uses the postgres image, a named volume and a pg_isready health check](compose-yaml.svg)

```yaml
services:
  shop:
    build: .
    ports: ["8080:8080"]
    environment:
      SPRING_PROFILES_ACTIVE: dev
      SPRING_DATASOURCE_URL: jdbc:postgresql://db:5432/shop
      SPRING_DATASOURCE_USERNAME: postgres
      SPRING_DATASOURCE_PASSWORD: ${DB_PASSWORD}
    depends_on:
      db: { condition: service_healthy }

  db:
    image: postgres:16
    environment:
      POSTGRES_DB: shop
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    ports: ["5432:5432"]            # only to use a SQL client from your laptop
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD", "pg_isready", "-U", "postgres"]
      interval: 5s
      retries: 10

volumes:
  pgdata:
```

```bash
# .env (next to compose.yaml; commit a .env.example, never the real one)
DB_PASSWORD=local-dev-only
```

## 2. Startup order and health checks

![Timeline of docker compose up: db starts and becomes healthy after 6 seconds; shop waits for it and is up at 14 seconds; without the healthy condition, shop starts at once and crashes with connection refused at 3 seconds; Compose also creates a network, a volume and two containers named after the project](startup-order.svg)

| `depends_on` condition | Waits for |
| --- | --- |
| *(none)* / `service_started` | The container to **start** (not to be ready!) |
| `service_healthy` | The **healthcheck** to pass |
| `service_completed_successfully` | A one-off container to **finish** (e.g. migrations) |

## 3. Everyday commands

![Eight everyday Docker Compose commands: up -d, up -d --build for one service, ps, logs -f, exec, stop, down which keeps volumes, and down -v which also deletes volumes and your data](compose-commands.svg)

```bash
docker compose config            # the final YAML after variables: great for debugging
docker compose up -d db          # only the infrastructure; run the app from your IDE
docker compose restart shop
docker compose run --rm shop java -version   # a one-off command
```

## 4. What `up` does

```widget
{ "type": "flow", "src": "up-flow.json" }
```

## 5. Several environments: override files

```yaml
# compose.override.yaml: applied AUTOMATICALLY in dev
services:
  shop:
    environment:
      JAVA_TOOL_OPTIONS: "-agentlib:jdwp=transport=dt_socket,server=y,suspend=n,address=*:5005"
    ports: ["5005:5005"]           # remote debugging from the IDE
```

```bash
docker compose -f compose.yaml -f compose.ci.yaml up -d   # explicit files for CI
```

> 💡 **Spring Boot 3.1+:** add `spring-boot-docker-compose` (dev only) and running the app from the IDE **starts compose.yaml for you** and configures datasource/Kafka/Redis connections automatically. For tests, **Testcontainers** does the same per test class.

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| `depends_on` without a condition, then "connection refused" | `healthcheck` + `condition: service_healthy` |
| `localhost` in URLs between services | The **service name**: `db`, `kafka` |
| `docker compose down -v` to "clean" | `down` keeps data; `-v` **deletes** it |
| Passwords written in `compose.yaml` and committed | `${VARIABLES}` + `.env` (ignored by Git) |
| Code changed but the old image runs | `up -d --build shop` |
| Using Compose as a production orchestrator for many servers | Kubernetes / ECS; Compose fits dev, CI and small single hosts |

## Key takeaways

- **One file** describes the stack; **one command** starts it.
- Services reach each other **by service name** on the project network.
- `depends_on` + **healthcheck** = correct startup order.
- `down` keeps volumes; **`down -v` deletes your data**.
- Secrets via `${VAR}` and an ignored `.env`.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
