# Linux for Java Developers

> **In one sentence:** on a server your Spring Boot app is just a **Linux process**: size its memory knowing that **`-Xmx` is only the heap**, run it as a **systemd service** with a dedicated user, and when it misbehaves use the **JDK tools** (`jcmd`, `jstack`) together with Linux tools (`top -H`, `dmesg`, `ulimit`) to find the **root cause** before restarting.

## 1. Installing and choosing a JDK

```bash
sudo apt install -y openjdk-21-jdk-headless      # Ubuntu (headless = no GUI libraries)
sudo dnf install -y java-21-openjdk-devel        # RHEL family
java -version
readlink -f "$(which java)"                      # where the real JDK is
sudo update-alternatives --config java           # switch between installed versions
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
```

> 💡 Install the **JDK**, not only a JRE, on servers: `jcmd`, `jstack` and `jfr` are your diagnostic tools.

## 2. Memory: the most common production surprise

![A Java process uses heap plus metaspace, thread stacks, code cache, direct buffers and JVM internals; with a 1 GB heap the process needs about 1.8 GB, above a 1.7 GB limit, so Linux kills it](jvm-memory.svg)

```bash
java -Xms512m -Xmx1g -jar shop.jar                  # fixed heap sizes (VMs)
java -XX:MaxRAMPercentage=75 -jar shop.jar          # relative to the container limit
java -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/var/tmp \
     -Xlog:gc*:file=/var/log/shop/gc.log:time,uptime:filecount=5,filesize=20m \
     -jar shop.jar
ps -o pid,rss,vsz,cmd -p 2210                       # RSS = real memory used (KB)
jcmd 2210 GC.heap_info                              # how full is the heap?
```

| Rule of thumb | |
| --- | --- |
| VM with 4 GB, only your app | `-Xmx` ≈ 2.5–3 GB |
| Container with a limit | `-XX:MaxRAMPercentage=70–75` |
| Many threads (Tomcat 200, pools) | each one ~0.5–1 MB of stack outside the heap |

## 3. Running it properly

A **systemd unit** (see *Processes & Services*) with `User=shop`, `Restart=on-failure`, `EnvironmentFile=` for secrets, and limits:

```ini
[Service]
User=shop
EnvironmentFile=/etc/shop/shop.env
ExecStart=/usr/bin/java -XX:MaxRAMPercentage=75 -jar /opt/shop/current/shop.jar
LimitNOFILE=65536            # file descriptors (sockets count!)
SuccessExitStatus=143        # 128 + SIGTERM = a normal stop for the JVM
TimeoutStopSec=30            # time for graceful shutdown before SIGKILL
```

## 4. Symptom → tool

![A map from seven symptoms of a Java service to the first command to run: top -H and jstack for CPU, jcmd for memory, jstack for hangs, dmesg for the OOM killer, ulimit for open files, jcmd VM flags and JFR](toolkit.svg)

```bash
PID=$(pgrep -f shop.jar)
sudo -u shop jcmd "$PID" help                         # everything jcmd can do
sudo -u shop jcmd "$PID" Thread.print > threads-1.txt # = jstack
sudo -u shop jcmd "$PID" GC.heap_dump /var/tmp/heap.hprof
sudo -u shop jcmd "$PID" JFR.start duration=60s filename=/var/tmp/rec.jfr
cat /proc/$PID/limits | grep "open files"
ls /proc/$PID/fd | wc -l                              # open files right now
```

## 5. Hunting a CPU-hungry thread

![Four steps: top finds the java process, top -H finds the busiest thread 2245, printf converts it to hex 8c5, and jstack shows that thread is running PriceCalculator.applyRules at line 87](cpu-hunt.svg)

## 6. "It died at 3 a.m."

```widget
{ "type": "flow", "src": "oom-flow.json" }
```

```bash
journalctl -u shop --since "03:00" --until "03:15"
dmesg -T | grep -iE "killed process|out of memory"
journalctl -k --since yesterday | grep -i oom
```

## 7. Collect evidence before restarting

When production is on fire, you'll want to restart. Take **60 seconds** first:

```bash
PID=$(pgrep -f shop.jar)
for i in 1 2 3; do sudo -u shop jcmd $PID Thread.print > /var/tmp/td-$i.txt; sleep 5; done
top -b -n 1 -H -p $PID > /var/tmp/top.txt
sudo -u shop jcmd $PID GC.heap_info > /var/tmp/heap.txt
# only if memory is the problem (big file, pauses the app):
# sudo -u shop jcmd $PID GC.heap_dump /var/tmp/heap.hprof
```

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| `-Xmx` = all the RAM / the container limit | Leave 25–30% for non-heap memory and the OS |
| Restarting immediately, every time | Thread dumps + heap info first (60 s) |
| Only a JRE on the server | The JDK: `jcmd`, `jstack`, `jfr` |
| Running `jcmd` as root or another user | `sudo -u shop jcmd …` |
| No GC logs | `-Xlog:gc*:file=…` with rotation |
| Default `LimitNOFILE` for a busy API | `LimitNOFILE=65536` in the unit |

## Key takeaways

- Process memory = **heap + metaspace + threads + code cache + direct buffers + JVM**; size `-Xmx` (or `MaxRAMPercentage`) with room to spare.
- **OutOfMemoryError** = heap full (Java); **exit 137 / OOMKilled** = the OS killed the whole process.
- Run as a **systemd service**, own user, `LimitNOFILE`, graceful stop (`143`).
- CPU → `top -H` + hex + `jstack`; hangs → several thread dumps; memory → `GC.heap_info`, GC logs, heap dump.
- **Collect evidence, then restart**, then fix the **root cause**.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
