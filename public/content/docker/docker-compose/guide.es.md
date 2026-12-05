# Docker Compose

> **En una frase:** Compose describe todo tu stack local (app, base de datos, broker, caché) en **un solo `compose.yaml`**; `docker compose up -d` crea una **red** donde los servicios se alcanzan **por nombre de servicio**, los **volúmenes**, y arranca todo en orden, esperando a los **health checks** cuando se lo pides.

## 1. Un compose.yaml para una app Spring Boot

![Un compose.yaml anotado con dos servicios: shop se construye desde el Dockerfile, publica el puerto 8080, llega a la base de datos por el nombre de servicio db y espera a que db esté sana; db usa la imagen de postgres, un volumen con nombre y un health check con pg_isready](compose-yaml.es.svg)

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
    ports: ["5432:5432"]            # solo para usar un cliente SQL desde tu portátil
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD", "pg_isready", "-U", "postgres"]
      interval: 5s
      retries: 10

volumes:
  pgdata:
```

```bash
# .env (junto a compose.yaml; sube un .env.example, nunca el real)
DB_PASSWORD=local-dev-only
```

## 2. Orden de arranque y health checks

![Línea de tiempo de docker compose up: db arranca y queda sana a los 6 segundos; shop la espera y está arriba a los 14 segundos; sin la condición healthy, shop arranca enseguida y falla con connection refused a los 3 segundos; Compose también crea una red, un volumen y dos contenedores con el nombre del proyecto](startup-order.es.svg)

| Condición de `depends_on` | Espera a |
| --- | --- |
| *(ninguna)* / `service_started` | Que el contenedor **arranque** (¡no que esté listo!) |
| `service_healthy` | Que pase el **healthcheck** |
| `service_completed_successfully` | Que un contenedor puntual **termine** (p. ej. migraciones) |

## 3. Comandos de todos los días

![Ocho comandos diarios de Docker Compose: up -d, up -d --build para un servicio, ps, logs -f, exec, stop, down que conserva los volúmenes, y down -v que también borra los volúmenes y tus datos](compose-commands.es.svg)

```bash
docker compose config            # el YAML final tras las variables: genial para depurar
docker compose up -d db          # solo la infraestructura; la app la corres desde el IDE
docker compose restart shop
docker compose run --rm shop java -version   # un comando puntual
```

## 4. Qué hace `up`

```widget
{ "type": "flow", "src": "up-flow.json" }
```

## 5. Varios entornos: archivos override

```yaml
# compose.override.yaml: se aplica AUTOMÁTICAMENTE en dev
services:
  shop:
    environment:
      JAVA_TOOL_OPTIONS: "-agentlib:jdwp=transport=dt_socket,server=y,suspend=n,address=*:5005"
    ports: ["5005:5005"]           # depuración remota desde el IDE
```

```bash
docker compose -f compose.yaml -f compose.ci.yaml up -d   # archivos explícitos para CI
```

> 💡 **Spring Boot 3.1+:** añade `spring-boot-docker-compose` (solo en dev) y al ejecutar la app desde el IDE **arranca compose.yaml por ti** y configura las conexiones de datasource/Kafka/Redis automáticamente. En tests, **Testcontainers** hace lo mismo por clase de test.

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| `depends_on` sin condición, y luego "connection refused" | `healthcheck` + `condition: service_healthy` |
| `localhost` en las URLs entre servicios | El **nombre del servicio**: `db`, `kafka` |
| `docker compose down -v` para "limpiar" | `down` conserva los datos; `-v` los **borra** |
| Contraseñas escritas en `compose.yaml` y subidas a Git | `${VARIABLES}` + `.env` (ignorado por Git) |
| Cambiaste el código pero corre la imagen vieja | `up -d --build shop` |
| Usar Compose como orquestador de producción en muchos servidores | Kubernetes / ECS; Compose sirve para dev, CI y anfitriones pequeños |

## Puntos clave

- **Un archivo** describe el stack; **un comando** lo arranca.
- Los servicios se alcanzan **por nombre de servicio** en la red del proyecto.
- `depends_on` + **healthcheck** = orden de arranque correcto.
- `down` conserva los volúmenes; **`down -v` borra tus datos**.
- Secretos con `${VAR}` y un `.env` ignorado.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
