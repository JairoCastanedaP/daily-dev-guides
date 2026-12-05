# Processes & Services

> **In one sentence:** every running program is a **process** with a **PID**, a parent and a user; you watch them with **`ps`** and **`top`**, stop them with **signals** (`kill` = polite **SIGTERM**, `kill -9` = brutal **SIGKILL**), and run long-lived apps as **systemd services** that start on boot, restart on failure and log to the **journal**.

## 1. The process tree

![systemd is process 1 and starts the services sshd, nginx, the Java app and postgres, each with its own PID and user; your SSH session and bash shell are children of sshd](process-tree.svg)

```bash
ps aux                       # every process: USER PID %CPU %MEM ... COMMAND
ps aux | grep [j]ava         # only java ([j] hides the grep itself)
pgrep -fl shop.jar           # PID by command line
ps -o pid,ppid,user,%cpu,%mem,etime,cmd -p 2210   # details of one process
pstree -p                    # the tree
jps -l                       # Java processes only (JDK tool)
```

## 2. Watching live: `top` / `htop`

```text
top - 10:42:01 up 12 days,  load average: 3.92, 2.10, 1.05      ← 1, 5, 15 minutes
Tasks: 187 total,   2 running
%Cpu(s): 86.0 us,  4.1 sy,  0.0 id,  9.0 wa                       ← wa = waiting for disk
MiB Mem :  7820.5 total,   312.4 free,  5102.3 used,  2405.8 buff/cache

  PID USER   %CPU %MEM     TIME+ COMMAND
 2210 shop  342.0 31.2  98:12.44 java
```

| In `top` | Meaning |
| --- | --- |
| `P` / `M` | sort by CPU / memory |
| `1` | one line per core (`%CPU` 342 = 3.4 cores busy) |
| `H` | show threads |
| `k` | kill a PID · `q` quit |
| **load average** | compare it with the cores (`nproc`): load 8 on 4 cores = overloaded |

```bash
free -h            # memory: look at "available", not "free"
uptime             # load average
vmstat 1 5         # CPU, memory, swap, IO every second
```

## 3. Signals: stopping a process

![SIGTERM asks the process to finish gracefully: stop new requests, complete current ones, clean up and exit with 0; SIGKILL kills it instantly with exit code 137 and no cleanup](signals.svg)

```bash
kill 2210            # SIGTERM: "please exit" (graceful)
sleep 30; kill -0 2210 && echo "still alive"
kill -9 2210         # SIGKILL: last resort
pkill -f shop.jar    # by name (careful: matches every line that contains it!)
kill -l              # list all signals
```

**Background jobs** in your shell: `command &` runs it in the background, `jobs` lists them, `fg` brings one back, `Ctrl+Z` pauses the current one, `bg` continues it in the background. They die when you log out: for anything long, use a **service** (or `tmux`/`screen` for interactive work).

## 4. systemd services

![An annotated systemd service file: the Unit section with description and order, the Service section with user, environment file, the java command and restart policy, and the Install section to start on boot](systemd-unit.svg)

```bash
sudo systemctl start shop          # start now
sudo systemctl stop shop           # stop (sends SIGTERM)
sudo systemctl restart shop
sudo systemctl enable --now shop   # start on boot + start now
systemctl status shop              # running? since when? last log lines
systemctl list-units --type=service --state=failed
sudo systemctl daemon-reload       # after editing a .service file
```

## 5. Logs with `journalctl`

```bash
journalctl -u shop -f                    # follow the service's logs
journalctl -u shop -n 200 --no-pager     # last 200 lines
journalctl -u shop --since "1 hour ago"
journalctl -u shop --since "2026-12-05 09:00" --until "09:30"
journalctl -u shop -p err                # only errors
journalctl -b -1                         # the previous boot (what happened before the crash?)
```

## 6. The service won't start

```widget
{ "type": "flow", "src": "service-flow.json" }
```

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| `nohup java -jar app.jar &` in production | A systemd unit (or a container) |
| `kill -9` as the first option | `kill`, wait, then `-9` |
| Running the service as root | `User=shop` in the unit |
| Editing the unit and only restarting | `daemon-reload` first |
| `systemctl start` but forgetting `enable` | `enable --now` |
| Reading `free` and panicking ("no free memory!") | Look at **available**: Linux uses free RAM as cache |

## Key takeaways

- A **process** has a PID, a parent (PPID), a user and resources; PID 1 is **systemd**.
- `ps aux`, `pgrep`, `top`/`htop`, `free -h`, `uptime` show what's running and how busy the machine is.
- **SIGTERM** (`kill`) = graceful; **SIGKILL** (`kill -9`) = instant, exit code **137**.
- Long-running apps are **systemd services**: `start/stop/restart/enable/status`.
- Their logs are in the **journal**: `journalctl -u name -f`.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
