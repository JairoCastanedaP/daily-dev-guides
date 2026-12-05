# Bash Scripting

> **In one sentence:** a Bash script is a text file of commands with **variables, conditions, loops and functions**; a **safe** script starts with **`set -euo pipefail`**, **quotes every variable**, uses **absolute paths**, and reports success or failure through its **exit code**, so cron, CI and systemd can trust it.

## 1. Your first safe script

![An annotated deploy script: the shebang, set -euo pipefail, variables, a required argument, a function, an if condition that exits with an error code, and a for loop with quoted variables](anatomy.svg)

```bash
chmod +x deploy.sh      # make it executable (once)
./deploy.sh 2.3.1       # run it
bash -x deploy.sh 2.3.1 # run it printing every command (debug)
shellcheck deploy.sh    # static analysis: catches most bugs
```

| `set` option | Effect |
| --- | --- |
| `-e` | Exit at the first command that fails |
| `-u` | Using an undefined variable is an error (typos!) |
| `-o pipefail` | A pipeline fails if **any** part fails, not just the last |
| `-x` | Print each command before running it (debug) |

## 2. Variables, arguments and quoting

```bash
NAME="shop"                       # no spaces around =
echo "Deploying $NAME"            # use it
echo "${NAME}-api"                # braces when text follows
TODAY=$(date +%F)                 # command substitution → 2026-12-05
PORT="${PORT:-8080}"              # default value if empty
VERSION="${1:?version required}"  # 1st argument, or stop with this message
echo "$0 $# $@"                   # script name, number of args, all args
export SPRING_PROFILES_ACTIVE=prod  # visible to child processes (java)
```

![With FILE set to monthly report.pdf, rm $FILE splits into two arguments and tries to delete two files, while rm "$FILE" passes one argument and deletes exactly that file](quoting.svg)

## 3. Conditions

```bash
if [[ -f "$JAR" ]]; then echo "found"; fi
if [[ "$ENV" == "prod" && "$FORCE" != "yes" ]]; then
  echo "refusing to deploy to prod without FORCE=yes"; exit 1
elif [[ -z "$ENV" ]]; then
  echo "ENV is empty"
else
  echo "deploying to $ENV"
fi
if grep -q "ERROR" app.log; then echo "errors found"; fi   # any command can be a condition
```

| Test | True when |
| --- | --- |
| `-f file` / `-d dir` | file / directory exists |
| `-z "$s"` / `-n "$s"` | string empty / not empty |
| `"$a" == "$b"` / `!=` | strings equal / different |
| `$n -eq 5`, `-lt`, `-gt`, `-ge` | number comparisons (or `(( n > 5 ))`) |

## 4. Exit codes, `&&` and `||`

![In mvnw test and-and deploy or-or notify, deploy only runs if the tests exit with 0; if the tests or the deploy fail, notify runs instead](exit-codes.svg)

## 5. Loops and functions

```bash
for host in api-1 api-2 api-3; do
  ssh "$host" 'sudo systemctl restart shop'
done

for f in /var/log/shop/*.log; do gzip "$f"; done

while read -r line; do
  echo "user: $line"
done < users.txt

for i in {1..30}; do                       # retry up to 30 times
  curl -fs localhost:8080/actuator/health && break
  sleep 2
done

backup() {
  local src="$1" dest="$2"                 # local variables
  tar -czf "$dest/backup-$(date +%F).tar.gz" "$src"
}
backup /var/lib/shop /backups
```

## 6. A real deploy script, step by step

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

## 7. Scheduling with cron

```text
# crontab -e        min hour day month weekday   command
0 3 * * *     /opt/scripts/backup.sh >> /var/log/backup.log 2>&1     # every day at 03:00
*/15 * * * *  /opt/scripts/check-disk.sh                            # every 15 minutes
0 8 * * 1     /opt/scripts/weekly-report.sh                         # Mondays at 08:00
```

> ⚠️ cron runs with a **tiny environment** (short `PATH`, no aliases, different folder): absolute paths, and always redirect the output to a log.

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| No `set -euo pipefail` | Put it on line 2 |
| `rm -rf $DIR/` (unquoted, maybe empty) | `rm -rf "${DIR:?}/"` |
| `NAME = value` | `NAME=value` |
| Relative paths in cron jobs | Absolute paths + log redirection |
| Script always exits 0 | `exit 1` (or let `set -e` do it) on failure |
| Huge Bash programs with complex logic | Past ~100 lines, consider Python or Java |

## Key takeaways

- Start every script with **`#!/usr/bin/env bash`** and **`set -euo pipefail`**; check it with **`shellcheck`**.
- `VAR=value`, **`"$VAR"` always quoted**, `$(command)`, `${1:?msg}`, `${VAR:-default}`.
- `if [[ … ]]`, `for … in …; do … done`, `while read`, functions with `local`.
- **Exit codes** drive everything: `0` = OK; `&&` / `||`; `exit 1` on failure.
- cron: `min hour day month weekday`, absolute paths, output to a log.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
