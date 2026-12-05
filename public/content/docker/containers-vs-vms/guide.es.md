# Contenedores vs. máquinas virtuales

> **En una frase:** una **máquina virtual** emula un ordenador completo con su **propio sistema operativo**, mientras que un **contenedor** es solo un **proceso de Linux** aislado por **namespaces** y limitado por **cgroups**, que comparte el kernel del anfitrión. Por eso los contenedores son pequeños, arrancan en segundos y te permiten **entregar la misma imagen en todas partes**.

## 1. Dos formas de aislar una aplicación

![Cada máquina virtual lleva un sistema operativo invitado completo sobre un hipervisor; los contenedores solo llevan la app y sus librerías y comparten el kernel del anfitrión a través de un motor de contenedores, por eso son más pequeños y arrancan más rápido](vm-vs-container.es.svg)

| | Máquina virtual | Contenedor |
| --- | --- | --- |
| Qué contiene | SO completo + kernel + libs + app | App + libs (sin kernel) |
| Tamaño | GBs | MBs (una imagen Java: ~200–400 MB) |
| Arranque | Minutos | Segundos (más el arranque de tu app) |
| Aislamiento | Fuerte (kernel propio) | De proceso (kernel compartido) |
| ¿Otro SO? | Sí (Windows sobre Linux) | No: los contenedores Linux necesitan un kernel Linux |

> 💡 No son enemigos: en la nube tus contenedores suelen correr **dentro de VMs** (una instancia EC2, un nodo de Kubernetes). Y Docker Desktop en Mac o Windows ejecuta una **pequeña VM Linux oculta**.

## 2. Qué es realmente un contenedor

![El anfitrión ve el proceso java como PID 4321 mientras que dentro del contenedor es el PID 1; los namespaces deciden lo que el proceso puede ver (PIDs, red, archivos, hostname, usuarios, IPC) y los cgroups limitan lo que puede usar (CPU, memoria, procesos, E/S de disco)](container-process.es.svg)

Puedes comprobarlo tú mismo:

```bash
docker run -d --name shop -p 8080:8080 shop:1.4.0
ps -ef | grep java               # en el anfitrión: un proceso normal, p. ej. PID 4321
docker exec shop ps              # dentro: el mismo proceso es el PID 1
docker top shop                  # los procesos del contenedor, vistos desde el anfitrión
docker stats shop                # CPU / memoria en vivo, medidas por cgroups
docker run --memory 512m --cpus 1 shop:1.4.0   # límites de cgroup
```

- **Namespaces** = lo que el proceso puede **ver**: sus propios PIDs, interfaz de red y puertos, sistema de archivos, hostname, usuarios.
- **cgroups** = lo que el proceso puede **usar**: CPU, memoria, número de procesos, E/S de disco.

## 3. Construye una vez, ejecuta en cualquier parte

![Un Dockerfile se construye en una imagen con un digest, se sube a un registro y la descargan el portátil, el CI y producción; los tres ejecutan la imagen idéntica y solo cambian las variables de entorno](build-once.es.svg)

La **imagen** empaqueta tu jar, la versión exacta de Java, la zona horaria y todas las librerías. La construyes **una vez**, pruebas **esa** imagen y promueves **el mismo digest** a producción. Lo que cambia entre entornos es la **configuración** (variables de entorno, secretos), nunca la imagen.

## 4. Qué pasa con `docker run`

```widget
{ "type": "flow", "src": "docker-run-flow.json" }
```

```bash
docker version                   # Client Y Server: dos programas
ls -l /var/run/docker.sock       # el socket con el que habla la CLI
sudo usermod -aG docker $USER    # usar docker sin sudo (¡vuelve a iniciar sesión!)
```

> ⚠️ El acceso a `docker.sock` es prácticamente **acceso root** al anfitrión. No lo montes dentro de contenedores salvo que sepas muy bien por qué.

## 5. Cuándo usar cada uno

| Usa una VM cuando… | Usa un contenedor cuando… |
| --- | --- |
| Necesitas otro SO (Windows, otro kernel) | Empaquetas tus propios servicios (Spring Boot, Node…) |
| Necesitas aislamiento fuerte entre clientes | Quieres despliegues rápidos y repetibles |
| Ejecutas software antiguo que espera una máquina completa | Quieres dev = test = prod |
| Gestionas la máquina en sí | Escalas muchas instancias pequeñas (Kubernetes, ECS) |

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| "Un contenedor es una VM ligera" | Es un **proceso** con namespaces + cgroups |
| Construir una imagen distinta por entorno | Una imagen; cambia las **variables de entorno** por entorno |
| Sin límite de memoria (`--memory`) | Limita siempre, y dimensiona la JVM para ello |
| Ejecutar todo como root en el contenedor | Un `USER` sin root (ver *Registros y seguridad*) |
| Montar `/var/run/docker.sock` "porque lo hacía un tutorial" | Solo para herramientas que de verdad lo necesitan |

## Puntos clave

- VM = **ordenador emulado** con su propio SO; contenedor = **proceso aislado** que comparte el kernel del anfitrión.
- Los **namespaces** aíslan lo que ve, los **cgroups** limitan lo que usa.
- Los contenedores son **pequeños y rápidos**; las VMs aíslan **más fuerte**. En la nube usas ambos.
- La CLI `docker` es un **cliente** del **daemon** (`dockerd` → containerd → runc → kernel).
- **Construye una vez**, ejecuta **la misma imagen** en todas partes; solo cambia la configuración.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
