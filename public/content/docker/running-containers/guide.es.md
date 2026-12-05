# Ejecutar contenedores

> **En una frase:** `docker run` crea y arranca un contenedor a partir de una imagen; las opciones van **antes de la imagen** (`-d`, `--name`, `-p ANFITRIÓN:CONTENEDOR`, `-e`, límites, política de reinicio), y lo operas con **`ps`, `logs`, `exec`, `inspect`, `stop` y `rm`**, recordando que **dentro de un contenedor `localhost` es el propio contenedor**.

## 1. Anatomía de `docker run`

![Un comando docker run dividido en sus opciones: -d ejecuta en segundo plano, --name da un nombre fijo, -p publica el puerto 8080 del anfitrión al 8080 del contenedor, -e fija el perfil de Spring, --memory y --cpus ponen límites, --restart define la política de reinicio y el último argumento es la imagen](run-anatomy.es.svg)

```bash
docker run -d --name shop \
  -p 8080:8080 \
  -e SPRING_PROFILES_ACTIVE=prod \
  --memory 1g --cpus 1 \
  --restart unless-stopped \
  ghcr.io/acme/shop:1.4.0

docker run --rm -it eclipse-temurin:21-jre java -version   # puntual, interactivo, se elimina solo
docker run --env-file ./shop.env shop:1.4.0               # muchas variables desde un archivo
```

| Opción | Significado |
| --- | --- |
| `-d` | En segundo plano (detached) |
| `-it` | Interactivo + terminal (para shells) |
| `--rm` | Eliminar al terminar |
| `--name` | Un nombre fijo |
| `-p 8081:8080` | Puerto 8081 del anfitrión → puerto 8080 del contenedor |
| `-e`, `--env-file` | Variables de entorno |
| `--memory`, `--cpus` | Límites de cgroup |
| `--restart no / on-failure / unless-stopped / always` | Política de reinicio |

## 2. Puertos y "localhost"

![Dos contenedores escuchan en el puerto 8080 por dentro; se publican en los puertos 8081 y 8082 del anfitrión con -p, así que el navegador llega a cada uno por un puerto distinto; dentro de un contenedor, localhost es el propio contenedor](ports.es.svg)

```bash
docker run -d --name shop-a -p 8081:8080 shop:1.4.0
docker run -d --name shop-b -p 8082:8080 shop:1.4.0
docker port shop-a                       # 8080/tcp -> 0.0.0.0:8081
docker run -p 127.0.0.1:8081:8080 …      # solo accesible desde esta máquina
```

> ⚠️ "Bind for 0.0.0.0:8080 failed: port is already allocated" → otro proceso o contenedor ya usa **ese puerto del anfitrión**. Elige otro puerto del anfitrión; el del contenedor puede seguir siendo 8080.

## 3. Operar contenedores

```bash
docker ps                      # en ejecución
docker ps -a                   # todos, incluidos los parados
docker logs -f --tail 100 shop # seguir las últimas 100 líneas
docker exec -it shop sh        # un shell dentro del contenedor EN EJECUCIÓN
docker exec shop env           # sus variables de entorno
docker inspect shop            # todo (JSON): IP, montajes, estado, código de salida
docker stats                   # CPU / memoria en vivo por contenedor
docker stop shop               # SIGTERM, luego SIGKILL a los 10 s (-t 30 para más)
docker start shop              # arrancar de nuevo el mismo contenedor
docker rm shop                 # eliminar (debe estar parado, o usa -f)
docker container prune         # eliminar todos los contenedores parados
```

## 4. La vida de un contenedor

![Un contenedor se crea, luego se arranca y queda en ejecución; se puede pausar y reanudar, detener, matar o caerse hasta el estado exited, arrancar de nuevo y finalmente eliminarse con rm, o rm -f si sigue en ejecución](lifecycle.es.svg)

| Código de salida | Suele significar |
| --- | --- |
| `0` | Terminó bien |
| `1` | La app falló (lee los logs) |
| `137` | Matado (SIGKILL): `docker kill`, o **sin memoria** (`OOMKilled: true`) |
| `143` | SIGTERM: un `docker stop` normal |

## 5. "Se para justo después de arrancar"

```widget
{ "type": "flow", "src": "exits-flow.json" }
```

```bash
docker ps -a --filter name=shop
docker logs shop
docker inspect -f '{{.State.ExitCode}} {{.State.OOMKilled}}' shop
docker run --rm -it --entrypoint sh shop:1.4.0      # explorar la imagen
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Opciones después del nombre de la imagen | `docker run [opciones] IMAGEN [args de la app]` |
| `-p 8080` creyendo que mapea 8080→8080 | `-p 8080:8080` (con un solo número, el puerto del anfitrión es aleatorio) |
| URL de la BD con `localhost` dentro del contenedor | `host.docker.internal` o el nombre del contenedor |
| `docker run` otra vez para "entrar" en un contenedor | `docker exec -it shop sh` |
| Escribir logs en archivos dentro del contenedor | Logs a **stdout**; léelos con `docker logs` |
| Cientos de contenedores parados | `--rm` para los puntuales, `docker container prune` |

## Puntos clave

- `docker run [opciones] IMAGEN [args]`: **opciones primero**.
- `-p ANFITRIÓN:CONTENEDOR`; los puertos del anfitrión deben ser únicos, los del contenedor no.
- **`localhost` dentro = el propio contenedor.**
- `ps -a`, `logs`, `exec`, `inspect`: tu kit de depuración.
- Exit **137** = matado (a menudo memoria), **143** = parada normal.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
