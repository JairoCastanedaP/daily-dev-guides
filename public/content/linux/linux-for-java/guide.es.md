# Linux para desarrolladores Java

> **En una frase:** en un servidor tu app Spring Boot es solo un **proceso Linux**: dimensiona su memoria sabiendo que **`-Xmx` es solo el heap**, ejecútala como **servicio systemd** con un usuario dedicado, y cuando se comporte mal usa las **herramientas del JDK** (`jcmd`, `jstack`) junto con las de Linux (`top -H`, `dmesg`, `ulimit`) para encontrar la **causa raíz** antes de reiniciar.

## 1. Instalar y elegir un JDK

```bash
sudo apt install -y openjdk-21-jdk-headless      # Ubuntu (headless = sin librerías gráficas)
sudo dnf install -y java-21-openjdk-devel        # familia RHEL
java -version
readlink -f "$(which java)"                      # dónde está el JDK real
sudo update-alternatives --config java           # cambiar entre versiones instaladas
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
```

> 💡 Instala el **JDK**, no solo un JRE, en los servidores: `jcmd`, `jstack` y `jfr` son tus herramientas de diagnóstico.

## 2. Memoria: la sorpresa más común en producción

![Un proceso Java usa el heap más metaspace, pilas de hilos, code cache, buffers directos y memoria interna de la JVM; con un heap de 1 GB el proceso necesita unos 1,8 GB, más que un límite de 1,7 GB, así que Linux lo mata](jvm-memory.es.svg)

```bash
java -Xms512m -Xmx1g -jar shop.jar                  # tamaños de heap fijos (VMs)
java -XX:MaxRAMPercentage=75 -jar shop.jar          # relativo al límite del contenedor
java -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/var/tmp \
     -Xlog:gc*:file=/var/log/shop/gc.log:time,uptime:filecount=5,filesize=20m \
     -jar shop.jar
ps -o pid,rss,vsz,cmd -p 2210                       # RSS = memoria real usada (KB)
jcmd 2210 GC.heap_info                              # ¿qué tan lleno está el heap?
```

| Regla práctica | |
| --- | --- |
| VM de 4 GB, solo tu app | `-Xmx` ≈ 2,5–3 GB |
| Contenedor con límite | `-XX:MaxRAMPercentage=70–75` |
| Muchos hilos (Tomcat 200, pools) | cada uno ~0,5–1 MB de pila fuera del heap |

## 3. Ejecutarla bien

Una **unidad systemd** (ver *Procesos y servicios*) con `User=shop`, `Restart=on-failure`, `EnvironmentFile=` para los secretos, y límites:

```ini
[Service]
User=shop
EnvironmentFile=/etc/shop/shop.env
ExecStart=/usr/bin/java -XX:MaxRAMPercentage=75 -jar /opt/shop/current/shop.jar
LimitNOFILE=65536            # descriptores de archivo (¡los sockets cuentan!)
SuccessExitStatus=143        # 128 + SIGTERM = una parada normal para la JVM
TimeoutStopSec=30            # tiempo para el apagado ordenado antes de SIGKILL
```

## 4. Síntoma → herramienta

![Un mapa de siete síntomas de un servicio Java al primer comando a ejecutar: top -H y jstack para CPU, jcmd para memoria, jstack para bloqueos, dmesg para el OOM killer, ulimit para archivos abiertos, flags de la VM con jcmd y JFR](toolkit.es.svg)

```bash
PID=$(pgrep -f shop.jar)
sudo -u shop jcmd "$PID" help                         # todo lo que puede hacer jcmd
sudo -u shop jcmd "$PID" Thread.print > threads-1.txt # = jstack
sudo -u shop jcmd "$PID" GC.heap_dump /var/tmp/heap.hprof
sudo -u shop jcmd "$PID" JFR.start duration=60s filename=/var/tmp/rec.jfr
cat /proc/$PID/limits | grep "open files"
ls /proc/$PID/fd | wc -l                              # archivos abiertos ahora mismo
```

## 5. Cazar el hilo que consume la CPU

![Cuatro pasos: top encuentra el proceso java, top -H encuentra el hilo más ocupado 2245, printf lo convierte a hex 8c5, y jstack muestra que ese hilo ejecuta PriceCalculator.applyRules en la línea 87](cpu-hunt.es.svg)

## 6. "Murió a las 3 a. m."

```widget
{ "type": "flow", "src": "oom-flow.json" }
```

```bash
journalctl -u shop --since "03:00" --until "03:15"
dmesg -T | grep -iE "killed process|out of memory"
journalctl -k --since yesterday | grep -i oom
```

## 7. Reúne evidencia antes de reiniciar

Cuando producción está en llamas, querrás reiniciar. Tómate **60 segundos** antes:

```bash
PID=$(pgrep -f shop.jar)
for i in 1 2 3; do sudo -u shop jcmd $PID Thread.print > /var/tmp/td-$i.txt; sleep 5; done
top -b -n 1 -H -p $PID > /var/tmp/top.txt
sudo -u shop jcmd $PID GC.heap_info > /var/tmp/heap.txt
# solo si el problema es la memoria (archivo grande, pausa la app):
# sudo -u shop jcmd $PID GC.heap_dump /var/tmp/heap.hprof
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| `-Xmx` = toda la RAM / el límite del contenedor | Deja un 25–30 % para la memoria fuera del heap y el SO |
| Reiniciar de inmediato, siempre | Primero thread dumps + info del heap (60 s) |
| Solo un JRE en el servidor | El JDK: `jcmd`, `jstack`, `jfr` |
| Ejecutar `jcmd` como root u otro usuario | `sudo -u shop jcmd …` |
| Sin logs de GC | `-Xlog:gc*:file=…` con rotación |
| `LimitNOFILE` por defecto en una API con mucho tráfico | `LimitNOFILE=65536` en la unidad |

## Puntos clave

- Memoria del proceso = **heap + metaspace + hilos + code cache + buffers directos + JVM**; dimensiona `-Xmx` (o `MaxRAMPercentage`) con margen.
- **OutOfMemoryError** = heap lleno (Java); **exit 137 / OOMKilled** = el SO mató todo el proceso.
- Ejecútala como **servicio systemd**, con su usuario, `LimitNOFILE` y parada ordenada (`143`).
- CPU → `top -H` + hex + `jstack`; bloqueos → varios thread dumps; memoria → `GC.heap_info`, logs de GC, heap dump.
- **Reúne evidencia, luego reinicia**, y después arregla la **causa raíz**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
