# Trabajar con archivos y texto

> **En una frase:** en Linux casi todo es **texto** (logs, configuración, CSV, la salida de los comandos), y lo procesas con **herramientas pequeñas** (`grep`, `sort`, `awk`, `sed`, `wc`…) conectadas por **tuberías `|`** y **redirecciones `>`**: la habilidad que más usarás cuando algo falle en producción.

## 1. Leer archivos

![Un archivo de log largo: head muestra las primeras líneas, less permite desplazarse y buscar, tail muestra las últimas y tail -f sigue las líneas nuevas mientras se escriben](viewers.es.svg)

```bash
cat application.yml          # imprime todo el archivo (archivos pequeños)
less /var/log/shop/app.log   # desplazar: Espacio/b, buscar: /ERROR, n = siguiente, G = final, q = salir
head -n 20 app.log           # primeras 20 líneas
tail -n 100 app.log          # últimas 100 líneas
tail -f app.log              # seguir en vivo (Ctrl+C para parar)
tail -F app.log              # seguir, incluso tras la rotación del log
zcat app.log.3.gz | less     # leer un log comprimido (rotado)
```

## 2. Editar archivos en la terminal

| Editor | Kit de supervivencia |
| --- | --- |
| **nano** (fácil) | Edita directamente · `Ctrl+O` guardar · `Ctrl+X` salir · `Ctrl+W` buscar |
| **vim** (está en todas partes) | `i` insertar · `Esc` dejar de insertar · `:w` guardar · `:q` salir · **`:wq`** guardar + salir · **`:q!`** salir sin guardar · `/palabra` buscar |

> 💡 ¿Atrapado en vim? Pulsa **`Esc`**, escribe **`:q!`** y Enter.

## 3. Flujos y redirección

![Un proceso lee de stdin (0) y escribe la salida normal en stdout (1) y los errores en stderr (2); los operadores de redirección los envían a archivos o a otros comandos](streams.es.svg)

```bash
./mvnw package > build.log            # stdout a un archivo (⚠ sobrescribe)
./mvnw package >> build.log           # añadir al final
./mvnw package > build.log 2>&1       # stdout Y stderr al mismo archivo
./mvnw package &> build.log           # lo mismo, atajo de bash
find / -name "*.jar" 2> /dev/null     # tirar los errores (Permission denied…)
./deploy.sh | tee deploy.log          # verlo Y guardarlo
set -o noclobber                      # proteger archivos: > no sobrescribe (usa >| para forzar)
```

## 4. `grep`: encontrar líneas

```bash
grep "ERROR" app.log                  # líneas que contienen ERROR
grep -i "timeout" app.log             # ignorar mayúsculas
grep -n "OrderId=9912" app.log        # con números de línea
grep -c "ERROR" app.log               # cuántas líneas
grep -v "DEBUG" app.log               # líneas SIN DEBUG
grep -A 20 "Exception" app.log        # + 20 líneas después (stack trace); -B antes, -C ambos
grep -E "ERROR|WARN" app.log          # expresión regular: ERROR o WARN
grep -r "spring.datasource" src/      # buscar en toda una carpeta
grep -rl "TODO" src/                  # solo los nombres de archivo
```

## 5. Tuberías: herramientas pequeñas, respuestas grandes

![Una tubería sobre app.log: grep conserva las 312 líneas ERROR, awk toma el nombre de la clase, sort y uniq -c cuentan cada una, sort -nr y head -3 muestran las tres clases que más fallan](pipeline.es.svg)

| Herramienta | Hace | Ejemplo |
| --- | --- | --- |
| `sort` | Ordena líneas (`-n` números, `-r` invertir, `-h` tamaños) | `sort -nr` |
| `uniq -c` | Cuenta líneas repetidas **contiguas** (así que: ¡`sort` antes!) | `sort \| uniq -c` |
| `cut` | Toma columnas por delimitador | `cut -d',' -f2` |
| `awk` | Toma campos separados por espacios, filtra, suma | `awk '{print $3}'` |
| `wc -l` | Cuenta líneas | `grep ERROR app.log \| wc -l` |
| `head` / `tail` | Primeras / últimas N | `head -3` |
| `tr` | Reemplaza caracteres | `tr ',' '\n'` |
| `xargs` | Convierte líneas en argumentos | `find . -name "*.tmp" \| xargs rm` |

```bash
# Las 10 IPs que más llaman a la API
awk '{print $1}' access.log | sort | uniq -c | sort -nr | head -10
# Peticiones por código de estado HTTP
awk '{print $9}' access.log | sort | uniq -c
# Total de la 3.ª columna de un CSV
awk -F',' '{sum += $3} END {print sum}' sales.csv
```

## 6. `sed`: buscar y reemplazar

```bash
sed 's/8080/9090/' application.properties        # imprime con el PRIMER 8080 de cada línea reemplazado
sed 's/8080/9090/g' application.properties       # g = todos en cada línea
sed -i.bak 's/8080/9090/g' application.properties  # edita el archivo, guarda una copia .bak
sed -n '100,120p' app.log                        # imprime las líneas 100 a 120
```

## 7. Investigar un error, paso a paso

```widget
{ "type": "flow", "src": "logs-flow.json" }
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| `cat` de un log de 2 GB | `less`, `tail`, `grep` |
| `> config.yml` sobre el archivo que querías leer | `cp` antes; `set -o noclobber` |
| `uniq -c` sin `sort` | `sort \| uniq -c` |
| `cmd 2>&1 > file` (orden incorrecto) | `cmd > file 2>&1` |
| Capturas de pantalla de logs en los tickets | Copia el texto: se puede buscar |
| `sed -i` sin copia de seguridad | `sed -i.bak …` o revisa el resultado sin `-i` antes |

## Puntos clave

- Ver: `less` (buscar), `head`, `tail`, **`tail -f`** (en vivo).
- Todo proceso tiene **stdin (0), stdout (1), stderr (2)**: `>` sobrescribe, `>>` añade, `2>` errores, `> f 2>&1` ambos.
- **`grep`** encuentra líneas (`-i -n -c -v -A -E -r`).
- **Tuberías**: `grep | awk | sort | uniq -c | sort -nr | head` responden preguntas reales en una línea.
- **`sed`** reemplaza texto; `-i.bak` edita archivos con seguridad.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
