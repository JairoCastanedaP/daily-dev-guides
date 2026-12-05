# Sistema de archivos y navegación

> **En una frase:** en Linux **todo cuelga de una sola raíz, `/`** (no hay `C:` ni `D:`); te mueves con **`cd`**, miras con **`ls`** y **`find`**, y apuntas a los archivos con **rutas absolutas** (`/var/log/app.log`) o **rutas relativas** (`../logs/app.log`).

## 1. Un árbol, una raíz

![Todo cuelga de una sola raíz /: home para usuarios, etc para configuración, var para logs y datos, opt para apps extra, tmp para temporales, usr y bin para programas, proc y dev para el kernel y los dispositivos](tree.es.svg)

> 💡 **"Todo es un archivo"**: los discos (`/dev/sda`), la info del kernel (`/proc/cpuinfo`), incluso el agujero negro `/dev/null` (`comando > /dev/null` tira la salida a la basura).

Un servicio Java típico en un servidor:

| Qué | Dónde |
| --- | --- |
| El jar | `/opt/shop/shop.jar` |
| Configuración | `/etc/shop/application.yml` |
| Logs | `/var/log/shop/` |
| Datos | `/var/lib/shop/` |
| La unidad de systemd | `/etc/systemd/system/shop.service` |

## 2. Rutas

![Estás en /home/jairo/app/src; al archivo de log se llega con la ruta absoluta /home/jairo/app/logs/app.log o con la relativa ../logs/app.log](paths.es.svg)

```bash
pwd                      # /home/jairo/app/src   (print working directory)
cd ..                    # sube un nivel → /home/jairo/app
cd logs                  # relativa → /home/jairo/app/logs
cd /var/log              # absoluta
cd ~  (o solo: cd)       # home → /home/jairo
cd -                     # vuelve a la carpeta anterior
```

> 🔑 En **scripts, tareas cron y unidades de systemd**, usa siempre **rutas absolutas**: no saben "dónde estás".

## 3. Mirar alrededor

![Un listado ls -lh con un directorio, un archivo jar y un enlace simbólico, con cada columna etiquetada: tipo y permisos, enlaces, dueño, grupo, tamaño, fecha y nombre](ls-long.es.svg)

```bash
ls                 # nombres
ls -lh             # formato largo, tamaños legibles
ls -la             # incluye ocultos (.env, .git, .bashrc)
ls -lhtr           # ordenado por fecha, lo más nuevo abajo
tree -L 2          # vista de árbol, 2 niveles (instala "tree")
file shop.jar      # ¿qué tipo de archivo es?
stat shop.jar      # todos los metadatos
```

## 4. Crear, copiar, mover, borrar

```bash
mkdir -p releases/2.3.1          # crear (con los padres)
touch notes.txt                  # crear un archivo vacío (o actualizar su fecha)
cp shop.jar shop.jar.bak         # copiar un archivo
cp -r config/ config-backup/     # copiar una carpeta (recursivo)
mv shop-2.3.1.jar releases/      # mover…
mv old-name.txt new-name.txt     # …o renombrar
rm notes.txt                     # borrar un archivo ⚠ no hay papelera
rm -r old-release/               # borrar una carpeta ⚠⚠
rm -ri old-release/              # preguntar antes de cada archivo
ln -s releases/2.3.1 current     # enlace simbólico: "current" → ese release
```

> ⚠️ **`rm -rf` no se puede deshacer.** Ejecuta antes `pwd` y `ls` sobre la ruta exacta. Nunca `rm -rf $DIR/` si `$DIR` puede estar vacía (se convierte en `rm -rf /`).

## 5. Buscar cosas

```bash
find /var/log -name "*.log"                 # por nombre (¡pon el patrón entre comillas!)
find . -type f -name "*.yml"                # solo archivos
find /opt -type d -name "config"            # solo carpetas
find /var/log -size +100M                   # más de 100 MB
find /tmp -mtime +7                         # modificados hace más de 7 días
find /tmp -name "*.tmp" -mtime +7 -delete   # ⚠ find + borrar (¡ejecútalo antes sin -delete!)
which java; whereis java                    # ¿dónde está un programa?
locate application.yml                      # búsqueda rápida en un índice (updatedb)
```

## 6. Espacio en disco

```bash
df -h                          # espacio libre por disco (disk free)
du -sh /var/log                # tamaño de una carpeta (disk usage)
du -sh /var/* | sort -h        # ¿qué carpeta es la más grande?
du -ah . | sort -h | tail -10  # las 10 cosas más grandes aquí
```

```widget
{ "type": "flow", "src": "disk-flow.json" }
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Rutas relativas en scripts y tareas cron | Rutas absolutas |
| `rm -rf` sin comprobar `pwd` | `pwd`, `ls <ruta>`, y luego borrar |
| `find . -name *.log` (sin comillas) | `find . -name "*.log"` |
| `rm` de un log que la app aún tiene abierto | `truncate -s 0 file.log` (o reinicia la app) |
| Poner tu app en `/tmp` | `/opt/app` (código) y `/var/lib/app` (datos) |
| Creer que `du` y `df` son lo mismo | `df` = por disco, `du` = por carpeta |

## Puntos clave

- Un árbol desde **`/`**: config en **`/etc`**, logs en **`/var/log`**, apps en **`/opt`**, usuarios en **`/home`** (`~`).
- Las rutas **absolutas** empiezan con `/`; las **relativas** parten de donde estás (`.`, `..`, `~`, `cd -`).
- `ls -lh` muestra tipo, permisos, dueño, grupo, tamaño, fecha y nombre; `-a` muestra los ocultos.
- `mkdir -p`, `cp -r`, `mv`, `rm` (¡sin deshacer!), `ln -s`.
- `find` busca por nombre, tipo, tamaño y antigüedad; `df -h` y `du -sh` encuentran qué llena el disco.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
