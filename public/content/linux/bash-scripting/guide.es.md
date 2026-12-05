# Scripts en Bash

> **En una frase:** un script de Bash es un archivo de texto con comandos que usa **variables, condiciones, bucles y funciones**; un script **seguro** empieza con **`set -euo pipefail`**, **pone cada variable entre comillas**, usa **rutas absolutas** e informa del éxito o el fallo mediante su **código de salida**, para que cron, el CI y systemd puedan confiar en él.

## 1. Tu primer script seguro

![Un script de despliegue anotado: el shebang, set -euo pipefail, variables, un argumento obligatorio, una función, una condición if que sale con código de error y un bucle for con variables entre comillas](anatomy.es.svg)

```bash
chmod +x deploy.sh      # hacerlo ejecutable (una vez)
./deploy.sh 2.3.1       # ejecutarlo
bash -x deploy.sh 2.3.1 # ejecutarlo imprimiendo cada comando (depurar)
shellcheck deploy.sh    # análisis estático: detecta la mayoría de los bugs
```

| Opción de `set` | Efecto |
| --- | --- |
| `-e` | Salir en el primer comando que falle |
| `-u` | Usar una variable no definida es un error (¡erratas!) |
| `-o pipefail` | Una tubería falla si falla **cualquier** parte, no solo la última |
| `-x` | Imprimir cada comando antes de ejecutarlo (depurar) |

## 2. Variables, argumentos y comillas

```bash
NAME="shop"                       # sin espacios junto al =
echo "Deploying $NAME"            # usarla
echo "${NAME}-api"                # llaves cuando sigue texto
TODAY=$(date +%F)                 # sustitución de comandos → 2026-12-05
PORT="${PORT:-8080}"              # valor por defecto si está vacía
VERSION="${1:?version required}"  # 1.er argumento, o parar con este mensaje
echo "$0 $# $@"                   # nombre del script, número de args, todos los args
export SPRING_PROFILES_ACTIVE=prod  # visible para los procesos hijos (java)
```

![Con FILE igual a monthly report.pdf, rm $FILE se divide en dos argumentos e intenta borrar dos archivos, mientras que rm "$FILE" pasa un argumento y borra exactamente ese archivo](quoting.es.svg)

## 3. Condiciones

```bash
if [[ -f "$JAR" ]]; then echo "found"; fi
if [[ "$ENV" == "prod" && "$FORCE" != "yes" ]]; then
  echo "refusing to deploy to prod without FORCE=yes"; exit 1
elif [[ -z "$ENV" ]]; then
  echo "ENV is empty"
else
  echo "deploying to $ENV"
fi
if grep -q "ERROR" app.log; then echo "errors found"; fi   # cualquier comando puede ser una condición
```

| Prueba | Verdadera cuando |
| --- | --- |
| `-f archivo` / `-d dir` | existe el archivo / directorio |
| `-z "$s"` / `-n "$s"` | texto vacío / no vacío |
| `"$a" == "$b"` / `!=` | textos iguales / distintos |
| `$n -eq 5`, `-lt`, `-gt`, `-ge` | comparaciones de números (o `(( n > 5 ))`) |

## 4. Códigos de salida, `&&` y `||`

![En mvnw test y-y deploy o-o notify, deploy solo se ejecuta si las pruebas salen con 0; si las pruebas o el deploy fallan, se ejecuta notify](exit-codes.es.svg)

## 5. Bucles y funciones

```bash
for host in api-1 api-2 api-3; do
  ssh "$host" 'sudo systemctl restart shop'
done

for f in /var/log/shop/*.log; do gzip "$f"; done

while read -r line; do
  echo "user: $line"
done < users.txt

for i in {1..30}; do                       # reintentar hasta 30 veces
  curl -fs localhost:8080/actuator/health && break
  sleep 2
done

backup() {
  local src="$1" dest="$2"                 # variables locales
  tar -czf "$dest/backup-$(date +%F).tar.gz" "$src"
}
backup /var/lib/shop /backups
```

## 6. Un script de despliegue real, paso a paso

```widget
{ "type": "flow", "src": "deploy-flow.json" }
```

```bash
#!/usr/bin/env bash
set -euo pipefail
VERSION="${1:?usage: deploy.sh <version>}"
BASE=/opt/shop
JAR="$BASE/releases/$VERSION/shop.jar"

[[ -f "$JAR" ]] || { echo "not found: $JAR" >&2; exit 1; }
PREVIOUS=$(readlink "$BASE/current")

ln -sfn "$BASE/releases/$VERSION" "$BASE/current"
sudo systemctl restart shop

for i in {1..30}; do
  if curl -fs http://localhost:8080/actuator/health > /dev/null; then
    echo "✅ $VERSION is up"; exit 0
  fi
  sleep 2
done

echo "❌ health check failed, rolling back to $PREVIOUS" >&2
ln -sfn "$PREVIOUS" "$BASE/current"
sudo systemctl restart shop
exit 1
```

## 7. Programar con cron

```text
# crontab -e        min hora día mes día-semana   comando
0 3 * * *     /opt/scripts/backup.sh >> /var/log/backup.log 2>&1     # todos los días a las 03:00
*/15 * * * *  /opt/scripts/check-disk.sh                            # cada 15 minutos
0 8 * * 1     /opt/scripts/weekly-report.sh                         # los lunes a las 08:00
```

> ⚠️ cron se ejecuta con un **entorno mínimo** (`PATH` corto, sin alias, otra carpeta): rutas absolutas, y redirige siempre la salida a un log.

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Sin `set -euo pipefail` | Ponlo en la línea 2 |
| `rm -rf $DIR/` (sin comillas, quizá vacía) | `rm -rf "${DIR:?}/"` |
| `NAME = value` | `NAME=value` |
| Rutas relativas en tareas cron | Rutas absolutas + redirección a un log |
| El script siempre sale con 0 | `exit 1` (o deja que `set -e` lo haga) ante un fallo |
| Programas Bash enormes con lógica compleja | Pasadas ~100 líneas, considera Python o Java |

## Puntos clave

- Empieza cada script con **`#!/usr/bin/env bash`** y **`set -euo pipefail`**; revísalo con **`shellcheck`**.
- `VAR=valor`, **`"$VAR"` siempre entre comillas**, `$(comando)`, `${1:?msg}`, `${VAR:-defecto}`.
- `if [[ … ]]`, `for … in …; do … done`, `while read`, funciones con `local`.
- Los **códigos de salida** lo dirigen todo: `0` = OK; `&&` / `||`; `exit 1` ante un fallo.
- cron: `min hora día mes día-semana`, rutas absolutas, salida a un log.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
