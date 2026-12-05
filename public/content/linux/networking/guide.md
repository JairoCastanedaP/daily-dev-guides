# Networking Tools

> **In one sentence:** you reach servers with **`ssh`** (using **keys**, not passwords) and move files with **`scp`/`rsync`**; services wait on **ports** (`ss -tlnp`), and when a connection fails you test each step of the request in order: **DNS** (`dig`) → **TCP** (`nc`) → **TLS** (`openssl`) → **HTTP** (`curl -v`).

## 1. SSH: your door to every server

![Your laptop keeps the private key; the server has a copy of your public key in authorized_keys; when you connect, ssh proves you own the private key without ever sending it](ssh-keys.svg)

```bash
ssh-keygen -t ed25519 -C "jairo@laptop"     # create a key pair (use a passphrase)
ssh-copy-id jairo@api-prod-1                # install your public key on the server
ssh jairo@api-prod-1                        # connect
ssh jairo@api-prod-1 'df -h; uptime'        # run a command and come back
```

`~/.ssh/config` saves typing:

```text
Host prod-api
    HostName 10.0.1.25
    User jairo
    IdentityFile ~/.ssh/id_ed25519
    ProxyJump bastion.shop.com        # through a bastion / jump host
```

Now `ssh prod-api` is enough.

## 2. Moving files

```bash
scp shop.jar prod-api:/tmp/                        # laptop → server
scp prod-api:/var/log/shop/app.log ./              # server → laptop
rsync -avz --progress build/ prod-api:/opt/shop/   # sync a folder (only changes)
curl -LO https://example.com/tool.tar.gz           # download a file (-L follow redirects)
wget https://example.com/tool.tar.gz               # same, with wget
```

## 3. Ports: who listens where?

![A server with four listening ports: ssh on 22 and nginx on 443 are open to the network, while the Java app on 8080 and postgres on 5432 listen only on 127.0.0.1, so only local processes like nginx can reach them](ports.svg)

```bash
sudo ss -tlnp                 # listening TCP ports + process
sudo ss -tnp | grep 5432      # current connections to postgres
sudo lsof -i :8080            # who uses port 8080?
ip -br a                      # my IP addresses
hostname -I
```

| Port | Usually |
| --- | --- |
| 22 | SSH |
| 80 / 443 | HTTP / HTTPS |
| 8080 / 8443 | Java app servers |
| 5432 / 3306 / 1521 | PostgreSQL / MySQL / Oracle |
| 6379 / 9092 | Redis / Kafka |

## 4. The journey of a request

![A request to https://api.shop.com goes through DNS resolution, a TCP connection, a TLS handshake and finally HTTP; dig, nc, openssl and curl test each step](request-journey.svg)

```bash
dig +short api.shop.com               # DNS (also: nslookup, getent hosts)
cat /etc/hosts                        # local overrides
nc -zv api.shop.com 443               # is the port reachable?
openssl s_client -connect api.shop.com:443 -servername api.shop.com </dev/null | openssl x509 -noout -dates
curl -v https://api.shop.com/actuator/health
curl -s -o /dev/null -w "%{http_code} %{time_total}s\n" https://api.shop.com/health
curl -X POST -H "Content-Type: application/json" -d '{"sku":"A1"}' http://localhost:8080/orders
```

| Symptom | Probably |
| --- | --- |
| `Could not resolve host` | DNS |
| **Timeout** | A firewall / security group drops the packets |
| **Connection refused** | Nothing listening on that port (or only on 127.0.0.1) |
| `certificate has expired` / `SSL` errors | TLS |
| `502` / `503` / `504` | The proxy can't reach the app behind it |

## 5. "Can't reach the API": step by step

```widget
{ "type": "flow", "src": "connect-flow.json" }
```

## 6. Firewalls and tunnels

```bash
sudo ufw status verbose                       # Ubuntu firewall
sudo ufw allow from 10.0.2.14 to any port 443 proto tcp
sudo firewall-cmd --list-all                  # RHEL family
ssh -L 5432:localhost:5432 prod-db            # tunnel: localhost:5432 on your laptop → the DB
```

> ☁️ In the cloud (AWS), there's another firewall **outside** the machine: the **security group**. Check both.

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| Logging in with passwords, sharing one key | One key per person, `authorized_keys`, revoke when someone leaves |
| Sending a private key by chat | Never: share only the **public** key |
| Opening a port to `0.0.0.0/0` "to test" | Open it only for the IP that needs it |
| Trusting `ping` alone | Test the real port: `nc -zv`, `curl` |
| App on `127.0.0.1` called from another machine | Proxy (nginx) or `server.address` + firewall |
| Database port open to the internet | Private network or an SSH tunnel |

## Key takeaways

- **SSH keys**: private key stays with you (`600`), public key goes to `authorized_keys`; `~/.ssh/config` for shortcuts.
- **scp / rsync** copy files; **curl** is your HTTP Swiss Army knife.
- **`ss -tlnp`** shows who listens on which port and address (`0.0.0.0` vs `127.0.0.1`).
- Debug in order: **DNS → TCP → TLS → HTTP**; timeout ≈ firewall, refused ≈ nothing listening.
- Open the **minimum**: one port, one source, through the firewall and the security group.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
