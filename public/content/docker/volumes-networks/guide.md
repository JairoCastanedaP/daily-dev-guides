# Volumes & Networks

> **In one sentence:** containers are **disposable**, so data that must survive goes into a **volume** (or a **bind mount** in development), and containers talk to each other **by name** on a **user-defined network**, publishing with `-p` only what must be reached from outside.

## 1. Three kinds of storage

![A named volume maps the database folder to storage managed by Docker, a bind mount maps a folder you choose on the host, and tmpfs keeps files only in memory](mounts.svg)

| | Named volume | Bind mount | tmpfs |
| --- | --- | --- | --- |
| Syntax | `-v pgdata:/var/lib/postgresql/data` | `-v ./config:/app/config:ro` | `--tmpfs /tmp` |
| Lives in | `/var/lib/docker/volumes/…` (Docker manages it) | A host path you choose | RAM |
| Typical use | Databases, uploads, anything to keep | Config and source code in dev | Temporary or sensitive files |
| Survives `docker rm`? | ✅ | ✅ (it's your folder) | ❌ |

```bash
docker volume create pgdata
docker run -d --name db -v pgdata:/var/lib/postgresql/data -e POSTGRES_PASSWORD=secret postgres:16
docker volume ls
docker volume inspect pgdata            # Mountpoint on the host
docker run --rm -v ./config:/app/config:ro shop:1.4.0   # :ro = read-only
docker volume prune                     # ⚠️ deletes unused volumes
```

> 💡 `--mount type=volume,source=pgdata,target=/var/lib/postgresql/data` is the long, more explicit syntax; it does the same.

## 2. What survives `docker rm`?

![Without a volume, removing and recreating a Postgres container leaves an empty database because the data lived in the writable layer; with a named volume the same steps keep all 1200 orders](data-lifetime.svg)

Backing up a volume (for databases, prefer their own dump tool):

```bash
docker exec db pg_dump -U postgres shop > shop-$(date +%F).sql
docker run --rm -v pgdata:/data -v "$PWD":/backup alpine tar czf /backup/pgdata.tgz -C /data .
```

## 3. Networks: talking by name

![On a user-defined network called shop-net, the shop container reaches the database at db:5432 and the cache at redis:6379 through built-in DNS; only shop publishes a port to the browser, so db and redis stay private](network-dns.svg)

```bash
docker network create shop-net
docker run -d --name db    --network shop-net -v pgdata:/var/lib/postgresql/data -e POSTGRES_PASSWORD=secret postgres:16
docker run -d --name redis --network shop-net redis:7
docker run -d --name shop  --network shop-net -p 8080:8080 \
  -e SPRING_DATASOURCE_URL=jdbc:postgresql://db:5432/postgres \
  -e SPRING_DATA_REDIS_HOST=redis \
  shop:1.4.0
docker network inspect shop-net         # who is connected, with which IP
docker exec shop getent hosts db        # name resolution from inside
```

| Network driver | Use |
| --- | --- |
| `bridge` (user-defined) | ✅ Default choice on one host; DNS by name |
| `bridge` (the default one) | Legacy: no DNS by name |
| `host` | Shares the host's network (Linux only); no isolation, no `-p` |
| `none` | No network at all |
| `overlay` | Across several hosts (Swarm); Kubernetes has its own model |

## 4. How a name becomes a connection

```widget
{ "type": "flow", "src": "dns-flow.json" }
```

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| A database without a volume | `-v pgdata:/var/lib/postgresql/data` |
| `docker compose down -v` / `volume prune` "to clean up" | Know that they **delete data** |
| Containers on the default bridge, connecting by IP | A user-defined network + **names** |
| Publishing the database port on a server | Keep it private; use an SSH tunnel to debug |
| `localhost:5432` from another container | `db:5432` |
| Bind-mounting over the folder that holds your jar | Mount config into a separate folder |

> ⚠️ On Linux servers, Docker writes its own iptables rules for published ports, which can bypass firewalls like `ufw`. Publish only what users need, or bind to `127.0.0.1:PORT:PORT`.

## Key takeaways

- Containers are **disposable**; data goes into **volumes**.
- **Named volume** for data, **bind mount** for dev config/code, **tmpfs** for memory-only files.
- On a **user-defined network**, containers reach each other **by name** (Docker DNS).
- `-p` is only for traffic from **outside**; services talking inside the network don't need it.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
