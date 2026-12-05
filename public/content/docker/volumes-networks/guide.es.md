# Volúmenes y redes

> **En una frase:** los contenedores son **desechables**, así que los datos que deben sobrevivir van a un **volumen** (o a un **bind mount** en desarrollo), y los contenedores se hablan **por nombre** en una **red definida por ti**, publicando con `-p` solo lo que se debe alcanzar desde fuera.

## 1. Tres tipos de almacenamiento

![Un volumen con nombre conecta la carpeta de la base de datos con almacenamiento gestionado por Docker, un bind mount conecta una carpeta que tú eliges del anfitrión y tmpfs guarda archivos solo en memoria](mounts.es.svg)

| | Volumen con nombre | Bind mount | tmpfs |
| --- | --- | --- | --- |
| Sintaxis | `-v pgdata:/var/lib/postgresql/data` | `-v ./config:/app/config:ro` | `--tmpfs /tmp` |
| Vive en | `/var/lib/docker/volumes/…` (lo gestiona Docker) | Una ruta del anfitrión que eliges | RAM |
| Uso típico | Bases de datos, subidas, todo lo que hay que conservar | Config y código en desarrollo | Archivos temporales o sensibles |
| ¿Sobrevive a `docker rm`? | ✅ | ✅ (es tu carpeta) | ❌ |

```bash
docker volume create pgdata
docker run -d --name db -v pgdata:/var/lib/postgresql/data -e POSTGRES_PASSWORD=secret postgres:16
docker volume ls
docker volume inspect pgdata            # Mountpoint en el anfitrión
docker run --rm -v ./config:/app/config:ro shop:1.4.0   # :ro = solo lectura
docker volume prune                     # ⚠️ borra los volúmenes sin uso
```

> 💡 `--mount type=volume,source=pgdata,target=/var/lib/postgresql/data` es la sintaxis larga y más explícita; hace lo mismo.

## 2. ¿Qué sobrevive a `docker rm`?

![Sin volumen, eliminar y recrear un contenedor de Postgres deja la base de datos vacía porque los datos vivían en la capa de escritura; con un volumen con nombre los mismos pasos conservan los 1200 pedidos](data-lifetime.es.svg)

Copia de seguridad de un volumen (para bases de datos, prefiere su propia herramienta de dump):

```bash
docker exec db pg_dump -U postgres shop > shop-$(date +%F).sql
docker run --rm -v pgdata:/data -v "$PWD":/backup alpine tar czf /backup/pgdata.tgz -C /data .
```

## 3. Redes: hablar por nombre

![En una red definida por ti llamada shop-net, el contenedor shop llega a la base de datos en db:5432 y a la caché en redis:6379 mediante el DNS integrado; solo shop publica un puerto al navegador, así que db y redis quedan privados](network-dns.es.svg)

```bash
docker network create shop-net
docker run -d --name db    --network shop-net -v pgdata:/var/lib/postgresql/data -e POSTGRES_PASSWORD=secret postgres:16
docker run -d --name redis --network shop-net redis:7
docker run -d --name shop  --network shop-net -p 8080:8080 \
  -e SPRING_DATASOURCE_URL=jdbc:postgresql://db:5432/postgres \
  -e SPRING_DATA_REDIS_HOST=redis \
  shop:1.4.0
docker network inspect shop-net         # quién está conectado, con qué IP
docker exec shop getent hosts db        # resolución de nombres desde dentro
```

| Driver de red | Uso |
| --- | --- |
| `bridge` (definida por ti) | ✅ La opción por defecto en un anfitrión; DNS por nombre |
| `bridge` (la de por defecto) | Heredada: sin DNS por nombre |
| `host` | Comparte la red del anfitrión (solo Linux); sin aislamiento, sin `-p` |
| `none` | Sin red |
| `overlay` | Entre varios anfitriones (Swarm); Kubernetes tiene su propio modelo |

## 4. Cómo un nombre se convierte en una conexión

```widget
{ "type": "flow", "src": "dns-flow.json" }
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Una base de datos sin volumen | `-v pgdata:/var/lib/postgresql/data` |
| `docker compose down -v` / `volume prune` "para limpiar" | Saber que **borran datos** |
| Contenedores en la bridge por defecto, conectando por IP | Una red definida por ti + **nombres** |
| Publicar el puerto de la base de datos en un servidor | Mantenerla privada; usar un túnel SSH para depurar |
| `localhost:5432` desde otro contenedor | `db:5432` |
| Un bind mount encima de la carpeta que tiene tu jar | Montar la config en una carpeta aparte |

> ⚠️ En servidores Linux, Docker escribe sus propias reglas de iptables para los puertos publicados, que pueden saltarse firewalls como `ufw`. Publica solo lo que necesitan los usuarios, o enlaza a `127.0.0.1:PUERTO:PUERTO`.

## Puntos clave

- Los contenedores son **desechables**; los datos van a **volúmenes**.
- **Volumen con nombre** para datos, **bind mount** para config/código en dev, **tmpfs** para archivos solo en memoria.
- En una **red definida por ti**, los contenedores se alcanzan **por nombre** (DNS de Docker).
- `-p` solo es para tráfico desde **fuera**; los servicios que hablan dentro de la red no lo necesitan.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
