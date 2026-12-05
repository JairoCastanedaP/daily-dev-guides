# Linux y la shell

> **En una frase:** **Linux** es el sistema operativo que ejecuta la mayoría de los servidores, contenedores y nubes; lo controlas mediante una **shell** (normalmente **bash**) en la que escribes **comandos** como `ls -l /var/log`: un **comando**, sus **opciones** y sus **argumentos**.

## 1. Por qué un desarrollador Java necesita Linux

Tu código corre en tu portátil unas horas al día, pero corre **en Linux 24/7**:
- **Servidores** (on-premise, AWS EC2) → casi siempre Linux.
- Imágenes **Docker** → un Linux pequeño dentro (Alpine, Debian, Ubuntu).
- **Kubernetes**, **pipelines de CI** (GitHub Actions, Jenkins) → Linux.

Cuando algo falla en producción, estarás **en una terminal**, sin ratón, leyendo logs. Esta sección te prepara para ese momento.

## 2. Linux por capas

![Cuatro capas anidadas: el hardware abajo, el kernel Linux que lo controla, la shell que lee tus comandos, y tú con tus programas arriba](layers.es.svg)

| Capa | Qué es | Ejemplo |
| --- | --- | --- |
| **Kernel** | El núcleo: controla CPU, memoria, discos, red, procesos | Linux 6.x |
| **Shell** | Un programa que lee tus comandos y le pide al kernel ejecutarlos | `bash`, `zsh`, `sh` |
| **Terminal** | La ventana que muestra la shell | GNOME Terminal, Windows Terminal, iTerm |
| **Distribución** | Kernel + herramientas + gestor de paquetes + configuración | Ubuntu, RHEL, Alpine |

> 💡 En Windows puedes tener un Linux real con **WSL** (`wsl --install`); en macOS la terminal es muy parecida (zsh, comandos Unix).

## 3. Distribuciones

![Tres familias de distribuciones: Debian con Ubuntu usando apt, Red Hat con RHEL, Rocky, Fedora y Amazon Linux usando dnf, y Alpine usando apk](distros.es.svg)

```bash
cat /etc/os-release        # ¿en qué distribución estoy?
uname -r                   # versión del kernel
sudo apt update && sudo apt install -y openjdk-21-jdk   # Ubuntu / Debian
sudo dnf install -y java-21-openjdk                     # RHEL / Rocky / Amazon Linux
apk add openjdk21                                       # Alpine (dentro de Docker)
```

## 4. Leer la terminal

![El prompt jairo@api-prod-1:~/app$ muestra usuario, máquina, carpeta actual y tipo de usuario; el comando ls -l -a --human-readable /var/log tiene comando, opciones y argumento](anatomy.es.svg)

```bash
whoami          # jairo        → ¿quién soy?
hostname        # api-prod-1   → ¿en qué máquina?
pwd             # /home/jairo/app → ¿dónde estoy?
date; uptime    # ¿qué hora es, cuánto lleva encendida?
```

> 🔑 **Antes de cambiar nada en un servidor: ¿quién soy, dónde estoy, en qué máquina?** `whoami`, `pwd`, `hostname`.

## 5. Qué pasa cuando pulsas Enter

```widget
{ "type": "flow", "src": "enter-flow.json" }
```

```bash
which java          # /usr/bin/java → dónde lo encontró la shell
type cd             # cd is a shell builtin
echo $PATH          # /usr/local/bin:/usr/bin:/bin:...
ls /does-not-exist; echo $?    # 2 → código de salida de error
```

## 6. Pedir ayuda (¡no adivines!)

| Comando | Qué obtienes |
| --- | --- |
| `ls --help` | Resumen corto de las opciones |
| `man ls` | El manual completo (`/palabra` para buscar, `q` para salir) |
| `tldr ls` | Ejemplos prácticos (instala `tldr` antes) |
| `apropos disk` | Comandos relacionados con una palabra |

## 7. Atajos de teclado que ahorran horas

| Teclas | Efecto |
| --- | --- |
| `Tab` / `Tab Tab` | Autocompletar / ver opciones |
| `↑` `↓` | Comando anterior / siguiente |
| `Ctrl+R` | Buscar en tu historial (escribe parte del comando) |
| `Ctrl+C` | Detener el comando en ejecución |
| `Ctrl+L` o `clear` | Limpiar la pantalla |
| `Ctrl+A` / `Ctrl+E` | Ir al inicio / final de la línea |
| `Ctrl+D` | Salir de la shell (cerrar sesión) |
| `!!` | Repetir el último comando (`sudo !!` = otra vez, como root) |

```bash
history | tail -20    # tus últimos 20 comandos
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Copiar y pegar comandos de internet sin leerlos | Entiende cada parte antes (`--help`, `man`) |
| Trabajar como `root` todo el tiempo | Usuario normal + `sudo` solo cuando haga falta |
| `LS`, `Cd`, `file.TXT` | Linux **distingue mayúsculas** |
| Espacios en nombres sin comillas: `cd My Docs` | `cd "My Docs"` o `cd My\ Docs` |
| No comprobar en qué servidor estás | `hostname` antes de algo destructivo |
| Descargar `.deb`/`.rpm` de sitios cualquiera | El gestor de paquetes (`apt`, `dnf`) |

## Puntos clave

- **Kernel** = núcleo del SO; **shell** = lee tus comandos; **distribución** = kernel + herramientas + gestor de paquetes.
- Una línea de comando = **comando + opciones + argumentos**, separados por espacios; todo **distingue mayúsculas**.
- El prompt te dice **usuario@host:carpeta** y `$` (usuario) o `#` (root).
- La shell encuentra los programas mediante **`$PATH`**; **código de salida 0** = éxito.
- `--help`, `man`, **Tab** y **Ctrl+R** son tus mejores amigos.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
