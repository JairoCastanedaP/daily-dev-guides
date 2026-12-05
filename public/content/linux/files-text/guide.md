# Working with Files & Text

> **In one sentence:** in Linux almost everything is **text** (logs, config, CSV, output of commands), and you process it with **small tools** (`grep`, `sort`, `awk`, `sed`, `wc`…) connected by **pipes `|`** and **redirections `>`**: the skill you'll use most when something breaks in production.

## 1. Reading files

![A long log file: head shows the first lines, less lets you scroll and search, tail shows the last lines and tail -f follows new lines as they are written](viewers.svg)

```bash
cat application.yml          # print the whole file (small files)
less /var/log/shop/app.log   # scroll: Space/b, search: /ERROR, n = next, G = end, q = quit
head -n 20 app.log           # first 20 lines
tail -n 100 app.log          # last 100 lines
tail -f app.log              # follow live (Ctrl+C to stop)
tail -F app.log              # follow, even after log rotation
zcat app.log.3.gz | less     # read a compressed (rotated) log
```

## 2. Editing files in the terminal

| Editor | Survival kit |
| --- | --- |
| **nano** (easy) | Edit directly · `Ctrl+O` save · `Ctrl+X` exit · `Ctrl+W` search |
| **vim** (everywhere) | `i` insert · `Esc` stop inserting · `:w` save · `:q` quit · **`:wq`** save + quit · **`:q!`** quit without saving · `/word` search |

> 💡 Stuck in vim? Press **`Esc`**, then type **`:q!`** and Enter.

## 3. Streams and redirection

![A process reads from stdin (0) and writes normal output to stdout (1) and errors to stderr (2); redirection operators send them to files or to other commands](streams.svg)

```bash
./mvnw package > build.log            # stdout to a file (⚠ overwrites)
./mvnw package >> build.log           # append
./mvnw package > build.log 2>&1       # stdout AND stderr to the same file
./mvnw package &> build.log           # same, bash shortcut
find / -name "*.jar" 2> /dev/null     # throw away the errors (Permission denied…)
./deploy.sh | tee deploy.log          # see it AND save it
set -o noclobber                      # protect files: > won't overwrite (use >| to force)
```

## 4. `grep`: find lines

```bash
grep "ERROR" app.log                  # lines containing ERROR
grep -i "timeout" app.log             # ignore case
grep -n "OrderId=9912" app.log        # with line numbers
grep -c "ERROR" app.log               # how many lines
grep -v "DEBUG" app.log               # lines WITHOUT DEBUG
grep -A 20 "Exception" app.log        # + 20 lines After (stack trace); -B before, -C both
grep -E "ERROR|WARN" app.log          # regular expression: ERROR or WARN
grep -r "spring.datasource" src/      # search a whole folder
grep -rl "TODO" src/                  # only the file names
```

## 5. Pipelines: small tools, big answers

![A pipeline over app.log: grep keeps the 312 ERROR lines, awk takes the class name, sort and uniq -c count each one, sort -nr and head -3 show the top three failing classes](pipeline.svg)

| Tool | Does | Example |
| --- | --- | --- |
| `sort` | Sorts lines (`-n` numbers, `-r` reverse, `-h` sizes) | `sort -nr` |
| `uniq -c` | Counts **adjacent** repeated lines (so: `sort` first!) | `sort \| uniq -c` |
| `cut` | Takes columns by delimiter | `cut -d',' -f2` |
| `awk` | Takes fields by spaces, filters, sums | `awk '{print $3}'` |
| `wc -l` | Counts lines | `grep ERROR app.log \| wc -l` |
| `head` / `tail` | First / last N | `head -3` |
| `tr` | Replaces characters | `tr ',' '\n'` |
| `xargs` | Turns lines into arguments | `find . -name "*.tmp" \| xargs rm` |

```bash
# Top 10 IPs hitting the API
awk '{print $1}' access.log | sort | uniq -c | sort -nr | head -10
# Requests per HTTP status
awk '{print $9}' access.log | sort | uniq -c
# Total of the 3rd column of a CSV
awk -F',' '{sum += $3} END {print sum}' sales.csv
```

## 6. `sed`: find and replace

```bash
sed 's/8080/9090/' application.properties        # print with the FIRST 8080 of each line replaced
sed 's/8080/9090/g' application.properties       # g = all on each line
sed -i.bak 's/8080/9090/g' application.properties  # edit the file, keep a .bak copy
sed -n '100,120p' app.log                        # print lines 100 to 120
```

## 7. Investigating an error, step by step

```widget
{ "type": "flow", "src": "logs-flow.json" }
```

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| `cat` of a 2 GB log | `less`, `tail`, `grep` |
| `> config.yml` on the file you wanted to read | `cp` first; `set -o noclobber` |
| `uniq -c` without `sort` | `sort \| uniq -c` |
| `cmd 2>&1 > file` (wrong order) | `cmd > file 2>&1` |
| Screenshots of logs in tickets | Copy the text: it's searchable |
| `sed -i` without a backup | `sed -i.bak …` or check the result without `-i` first |

## Key takeaways

- View: `less` (search), `head`, `tail`, **`tail -f`** (live).
- Every process has **stdin (0), stdout (1), stderr (2)**: `>` overwrite, `>>` append, `2>` errors, `> f 2>&1` both.
- **`grep`** finds lines (`-i -n -c -v -A -E -r`).
- **Pipelines**: `grep | awk | sort | uniq -c | sort -nr | head` answer real questions in one line.
- **`sed`** replaces text; `-i.bak` edits files safely.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
