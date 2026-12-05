# Procesos y servicios

> **En una frase:** cada programa en ejecución es un **proceso** con un **PID**, un padre y un usuario; los vigilas con **`ps`** y **`top`**, los detienes con **señales** (`kill` = **SIGTERM** educado, `kill -9` = **SIGKILL** brutal), y ejecutas las apps de larga vida como **servicios systemd** que arrancan al encender, se reinician ante fallos y escriben en el **journal**.

## 1. El árbol de procesos

![systemd es el proceso 1 y arranca los servicios sshd, nginx, la app Java y postgres, cada uno con su PID y su usuario; tu sesión SSH y tu shell bash son hijos de sshd](process-tree.es.svg)

```bash
ps aux                       # todos los procesos: USER PID %CPU %MEM ... COMMAND
ps aux | grep [j]ava         # solo java ([j] esconde el propio grep)
pgrep -fl shop.jar           # PID por línea de comando
ps -o pid,ppid,user,%cpu,%mem,etime,cmd -p 2210   # detalles de un proceso
pstree -p                    # el árbol
jps -l                       # solo procesos Java (herramienta del JDK)
```

## 2. Vigilar en vivo: `top` / `htop`

```text
top - 10:42:01 up 12 days,  load average: 3.92, 2.10, 1.05      ← 1, 5, 15 minutos
Tasks: 187 total,   2 running
%Cpu(s): 86.0 us,  4.1 sy,  0.0 id,  9.0 wa                       ← wa = esperando al disco
MiB Mem :  7820.5 total,   312.4 free,  5102.3 used,  2405.8 buff/cache

  PID USER   %CPU %MEM     TIME+ COMMAND
 2210 shop  342.0 31.2  98:12.44 java
```

| En `top` | Significado |
| --- | --- |
| `P` / `M` | ordenar por CPU / memoria |
| `1` | una línea por núcleo (`%CPU` 342 = 3,4 núcleos ocupados) |
| `H` | mostrar hilos |
| `k` | matar un PID · `q` salir |
| **load average** | compáralo con los núcleos (`nproc`): carga 8 en 4 núcleos = sobrecargado |

```bash
free -h            # memoria: mira "available", no "free"
uptime             # load average
vmstat 1 5         # CPU, memoria, swap, IO cada segundo
```

## 3. Señales: detener un proceso

![SIGTERM le pide al proceso terminar ordenadamente: dejar de aceptar peticiones, terminar las actuales, limpiar y salir con 0; SIGKILL lo mata al instante con código 137 y sin limpieza](signals.es.svg)

```bash
kill 2210            # SIGTERM: "por favor sal" (ordenado)
sleep 30; kill -0 2210 && echo "still alive"
kill -9 2210         # SIGKILL: último recurso
pkill -f shop.jar    # por nombre (¡cuidado: coincide con toda línea que lo contenga!)
kill -l              # lista todas las señales
```

**Trabajos en segundo plano** en tu shell: `comando &` lo ejecuta en segundo plano, `jobs` los lista, `fg` trae uno de vuelta, `Ctrl+Z` pausa el actual, `bg` lo continúa en segundo plano. Mueren al cerrar sesión: para algo largo, usa un **servicio** (o `tmux`/`screen` para trabajo interactivo).

## 4. Servicios systemd

![Un archivo de servicio systemd anotado: la sección Unit con descripción y orden, la sección Service con usuario, archivo de entorno, el comando java y la política de reinicio, y la sección Install para arrancar al encender](systemd-unit.es.svg)

```bash
sudo systemctl start shop          # arrancar ahora
sudo systemctl stop shop           # detener (envía SIGTERM)
sudo systemctl restart shop
sudo systemctl enable --now shop   # arrancar al encender + arrancar ahora
systemctl status shop              # ¿corre? ¿desde cuándo? últimas líneas de log
systemctl list-units --type=service --state=failed
sudo systemctl daemon-reload       # tras editar un archivo .service
```

## 5. Logs con `journalctl`

```bash
journalctl -u shop -f                    # seguir los logs del servicio
journalctl -u shop -n 200 --no-pager     # últimas 200 líneas
journalctl -u shop --since "1 hour ago"
journalctl -u shop --since "2026-12-05 09:00" --until "09:30"
journalctl -u shop -p err                # solo errores
journalctl -b -1                         # el arranque anterior (¿qué pasó antes de la caída?)
```

## 6. El servicio no arranca

```widget
{ "type": "flow", "src": "service-flow.json" }
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| `nohup java -jar app.jar &` en producción | Una unidad systemd (o un contenedor) |
| `kill -9` como primera opción | `kill`, esperar, luego `-9` |
| Ejecutar el servicio como root | `User=shop` en la unidad |
| Editar la unidad y solo reiniciar | Primero `daemon-reload` |
| `systemctl start` pero olvidar `enable` | `enable --now` |
| Leer `free` y entrar en pánico ("¡no hay memoria libre!") | Mira **available**: Linux usa la RAM libre como caché |

## Puntos clave

- Un **proceso** tiene PID, padre (PPID), usuario y recursos; el PID 1 es **systemd**.
- `ps aux`, `pgrep`, `top`/`htop`, `free -h`, `uptime` muestran qué corre y qué tan ocupada está la máquina.
- **SIGTERM** (`kill`) = ordenado; **SIGKILL** (`kill -9`) = instantáneo, código de salida **137**.
- Las apps de larga vida son **servicios systemd**: `start/stop/restart/enable/status`.
- Sus logs están en el **journal**: `journalctl -u nombre -f`.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
