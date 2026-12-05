# Usuarios y permisos

> **En una frase:** cada archivo tiene un **dueño**, un **grupo** y tres conjuntos de permisos (**leer, escribir, ejecutar**) para el **dueño**, el **grupo** y **todos los demás**; los cambias con **`chmod`** y **`chown`**, haces tareas de administración con **`sudo`**, y la regla de oro es el **mínimo privilegio**: da exactamente lo necesario, nunca `777`.

## 1. Usuarios y grupos

```bash
whoami                  # jairo
id                      # uid=1001(jairo) gid=1001(jairo) groups=1001(jairo),27(sudo),998(docker)
groups                  # jairo sudo docker
cat /etc/passwd | tail -3   # los usuarios (también los de sistema como shop, nginx, postgres)
getent group shop       # quién está en el grupo shop
```

| Tipo de usuario | Ejemplo | Para qué |
| --- | --- | --- |
| **root** (uid 0) | `root` | Control total: ignora los permisos ⚠ |
| **Usuarios humanos** | `jairo`, `maria` | Personas que inician sesión |
| **Usuarios de sistema / servicio** | `shop`, `nginx`, `postgres` | Ejecutan un servicio, no pueden iniciar sesión |

## 2. Leer permisos

![La cadena de permisos -rwxr-x--- dividida en tipo, dueño rwx, grupo r-x y otros nada; con r=4, w=2, x=1 cada trío suma 7, 5 y 0, así que el modo octal es 750](decode.es.svg)

![Un archivo de configuración con modo 640, del usuario shop y el grupo shop: el dueño puede leer y escribir, jairo en el grupo shop solo puede leer, maria fuera del grupo recibe permission denied](who-can.es.svg)

## 3. Qué significan r, w, x, y los modos que usarás

![r, w y x significan cosas distintas en archivos y directorios; los modos habituales son 644 para archivos, 755 para scripts y carpetas, 600 y 700 para cosas privadas, 640 para config legible por un grupo, y 777 se debe evitar](modes.es.svg)

## 4. `chmod`: cambiar los permisos

```bash
chmod 644 application.yml        # octal: rw-r--r--
chmod 750 deploy.sh              # rwxr-x---
chmod +x deploy.sh               # añade ejecución para todos (u, g y o)
chmod u+x,g-w file               # simbólico: u/g/o/a  +/-/=  r/w/x
chmod -R g+rX /opt/shop          # recursivo; X = x solo en carpetas (y archivos ya ejecutables)
chmod 600 ~/.ssh/id_ed25519      # clave privada: solo yo
chmod 700 ~/.ssh
```

## 5. `chown`: cambiar el dueño

```bash
sudo chown shop app.log                 # nuevo dueño
sudo chown shop:shop app.log            # dueño y grupo
sudo chown -R shop:shop /var/log/shop   # recursivamente
sudo chgrp developers report.csv        # solo el grupo
```

> Solo **root** puede darle un archivo a otro usuario (`chown`); como dueño puedes cambiar su modo (`chmod`).

## 6. `sudo`: poderes de administrador, un comando a la vez

```bash
sudo systemctl restart shop        # ejecuta UN comando como root (pide TU contraseña)
sudo -u shop ./check-config.sh     # ejecuta como otro usuario (genial para probar permisos)
sudo -i                            # una shell de root ⚠ (úsala poco; sal con exit al terminar)
sudo usermod -aG docker jairo      # añade a jairo al grupo docker (-a = append, ¡añadir!)
sudo useradd -r -s /usr/sbin/nologin shop   # crea un usuario de servicio que no puede iniciar sesión
sudo visudo                        # edita las reglas de sudo con seguridad
```

> ⚠️ `usermod -G docker jairo` **sin `-a`** quita a jairo de todos los demás grupos. Los grupos nuevos se aplican en el **siguiente inicio de sesión** (`newgrp docker` para la shell actual).

## 7. "Permission denied": arréglalo bien

```widget
{ "type": "flow", "src": "denied-flow.json" }
```

## 8. Mínimo privilegio para un servicio Java

| Cosa | Dueño:grupo | Modo |
| --- | --- | --- |
| `/opt/shop/shop.jar` | `root:shop` | `640` (la app lo lee, no lo puede cambiar) |
| `/etc/shop/application.yml` (con secretos) | `root:shop` | `640` |
| `/var/log/shop/` | `shop:shop` | `750` |
| El proceso | corre como **`shop`** | nunca como root |

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| `chmod 777` para "arreglar" un error | Averigua quién necesita acceso; `chown` / grupo / `chmod` mínimo |
| Ejecutar la app como `root` | Un usuario de servicio dedicado |
| `sudo` antes de cada comando por costumbre | Solo para tareas de administración |
| `usermod -G grupo usuario` (sin `-a`) | `usermod -aG grupo usuario` |
| Clave SSH con `644` | `600` para claves, `700` para `~/.ssh` |
| Olvidar la `x` en las carpetas padre | `namei -l /ruta/completa` |

## Puntos clave

- Tres tríos: **dueño (u)**, **grupo (g)**, **otros (o)**; cada uno **r=4, w=2, x=1** → modos como `644`, `755`, `600`, `750`.
- En carpetas: **r** = listar, **w** = crear/borrar dentro, **x** = entrar.
- **`chmod`** cambia el modo, **`chown`** el dueño/grupo, **`sudo`** ejecuta un comando como root.
- Los servicios corren con **su propio usuario sin privilegios**.
- **Mínimo privilegio**: nunca `777`; encuentra la causa real del "Permission denied".

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
