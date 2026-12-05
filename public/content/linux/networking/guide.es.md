# Herramientas de red

> **En una frase:** llegas a los servidores con **`ssh`** (usando **claves**, no contraseñas) y mueves archivos con **`scp`/`rsync`**; los servicios esperan en **puertos** (`ss -tlnp`), y cuando una conexión falla pruebas cada paso de la petición en orden: **DNS** (`dig`) → **TCP** (`nc`) → **TLS** (`openssl`) → **HTTP** (`curl -v`).

## 1. SSH: tu puerta a cada servidor

![Tu portátil guarda la clave privada; el servidor tiene una copia de tu clave pública en authorized_keys; al conectarte, ssh demuestra que tienes la clave privada sin enviarla nunca](ssh-keys.es.svg)

```bash
ssh-keygen -t ed25519 -C "jairo@laptop"     # crea un par de claves (usa una passphrase)
ssh-copy-id jairo@api-prod-1                # instala tu clave pública en el servidor
ssh jairo@api-prod-1                        # conectar
ssh jairo@api-prod-1 'df -h; uptime'        # ejecutar un comando y volver
```

`~/.ssh/config` te ahorra escribir:

```text
Host prod-api
    HostName 10.0.1.25
    User jairo
    IdentityFile ~/.ssh/id_ed25519
    ProxyJump bastion.shop.com        # a través de un bastión / jump host
```

Ahora basta con `ssh prod-api`.

## 2. Mover archivos

```bash
scp shop.jar prod-api:/tmp/                        # portátil → servidor
scp prod-api:/var/log/shop/app.log ./              # servidor → portátil
rsync -avz --progress build/ prod-api:/opt/shop/   # sincroniza una carpeta (solo cambios)
curl -LO https://example.com/tool.tar.gz           # descarga un archivo (-L sigue redirecciones)
wget https://example.com/tool.tar.gz               # lo mismo, con wget
```

## 3. Puertos: ¿quién escucha dónde?

![Un servidor con cuatro puertos a la escucha: ssh en 22 y nginx en 443 están abiertos a la red, mientras la app Java en 8080 y postgres en 5432 escuchan solo en 127.0.0.1, así que solo procesos locales como nginx pueden llegar](ports.es.svg)

```bash
sudo ss -tlnp                 # puertos TCP a la escucha + proceso
sudo ss -tnp | grep 5432      # conexiones actuales a postgres
sudo lsof -i :8080            # ¿quién usa el puerto 8080?
ip -br a                      # mis direcciones IP
hostname -I
```

| Puerto | Normalmente |
| --- | --- |
| 22 | SSH |
| 80 / 443 | HTTP / HTTPS |
| 8080 / 8443 | Servidores de apps Java |
| 5432 / 3306 / 1521 | PostgreSQL / MySQL / Oracle |
| 6379 / 9092 | Redis / Kafka |

## 4. El viaje de una petición

![Una petición a https://api.shop.com pasa por la resolución DNS, una conexión TCP, el handshake TLS y finalmente HTTP; dig, nc, openssl y curl prueban cada paso](request-journey.es.svg)

```bash
dig +short api.shop.com               # DNS (también: nslookup, getent hosts)
cat /etc/hosts                        # sobrescrituras locales
nc -zv api.shop.com 443               # ¿se llega al puerto?
openssl s_client -connect api.shop.com:443 -servername api.shop.com </dev/null | openssl x509 -noout -dates
curl -v https://api.shop.com/actuator/health
curl -s -o /dev/null -w "%{http_code} %{time_total}s\n" https://api.shop.com/health
curl -X POST -H "Content-Type: application/json" -d '{"sku":"A1"}' http://localhost:8080/orders
```

| Síntoma | Probablemente |
| --- | --- |
| `Could not resolve host` | DNS |
| **Timeout** | Un firewall / security group descarta los paquetes |
| **Connection refused** | Nada escucha en ese puerto (o solo en 127.0.0.1) |
| `certificate has expired` / errores `SSL` | TLS |
| `502` / `503` / `504` | El proxy no llega a la app que tiene detrás |

## 5. "No llego a la API": paso a paso

```widget
{ "type": "flow", "src": "connect-flow.json" }
```

## 6. Firewalls y túneles

```bash
sudo ufw status verbose                       # firewall de Ubuntu
sudo ufw allow from 10.0.2.14 to any port 443 proto tcp
sudo firewall-cmd --list-all                  # familia RHEL
ssh -L 5432:localhost:5432 prod-db            # túnel: localhost:5432 en tu portátil → la BD
```

> ☁️ En la nube (AWS) hay otro firewall **fuera** de la máquina: el **security group**. Revisa ambos.

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Entrar con contraseñas, compartir una sola clave | Una clave por persona, `authorized_keys`, revocar cuando alguien se va |
| Enviar una clave privada por chat | Nunca: comparte solo la clave **pública** |
| Abrir un puerto a `0.0.0.0/0` "para probar" | Ábrelo solo para la IP que lo necesita |
| Confiar solo en `ping` | Prueba el puerto real: `nc -zv`, `curl` |
| App en `127.0.0.1` llamada desde otra máquina | Proxy (nginx) o `server.address` + firewall |
| Puerto de la base de datos abierto a internet | Red privada o un túnel SSH |

## Puntos clave

- **Claves SSH**: la privada se queda contigo (`600`), la pública va a `authorized_keys`; `~/.ssh/config` para atajos.
- **scp / rsync** copian archivos; **curl** es tu navaja suiza HTTP.
- **`ss -tlnp`** muestra quién escucha en qué puerto y dirección (`0.0.0.0` vs `127.0.0.1`).
- Depura en orden: **DNS → TCP → TLS → HTTP**; timeout ≈ firewall, refused ≈ nada escuchando.
- Abre lo **mínimo**: un puerto, un origen, en el firewall y en el security group.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
