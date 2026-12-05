# Containers vs. Virtual Machines

> **In one sentence:** a **virtual machine** emulates a whole computer with its **own operating system**, while a **container** is just a **Linux process** isolated by **namespaces** and limited by **cgroups**, sharing the host kernel. That's why containers are small, start in seconds and let you **ship the same image everywhere**.

## 1. Two ways to isolate an application

![Each virtual machine carries a full guest operating system on top of a hypervisor; containers only carry the app and its libraries and share the host kernel through a container engine, so they are smaller and start faster](vm-vs-container.svg)

| | Virtual machine | Container |
| --- | --- | --- |
| What it contains | Full OS + kernel + libs + app | App + libs (no kernel) |
| Size | GBs | MBs (a Java image: ~200–400 MB) |
| Start time | Minutes | Seconds (plus your app's startup) |
| Isolation | Strong (own kernel) | Process-level (shared kernel) |
| Runs a different OS? | Yes (Windows on Linux) | No: Linux containers need a Linux kernel |

> 💡 They are not enemies: in the cloud, your containers usually run **inside VMs** (an EC2 instance, a Kubernetes node). And Docker Desktop on a Mac or Windows runs a **small hidden Linux VM**.

## 2. What a container really is

![The host sees the java process as PID 4321 while inside the container it is PID 1; namespaces decide what the process can see (PIDs, network, filesystem, hostname, users, IPC) and cgroups limit what it can use (CPU, memory, processes, disk I/O)](container-process.svg)

You can prove it yourself:

```bash
docker run -d --name shop -p 8080:8080 shop:1.4.0
ps -ef | grep java               # on the host: a normal process, e.g. PID 4321
docker exec shop ps              # inside: the same process is PID 1
docker top shop                  # the container's processes, seen from the host
docker stats shop                # live CPU / memory, measured by cgroups
docker run --memory 512m --cpus 1 shop:1.4.0   # cgroup limits
```

- **Namespaces** = what the process can **see**: its own PIDs, network interface and ports, filesystem, hostname, users.
- **cgroups** = what the process can **use**: CPU, memory, number of processes, disk I/O.

## 3. Build once, run anywhere

![A Dockerfile is built into an image with a digest, pushed to a registry, and pulled by the laptop, CI and production; all three run the identical image and only the environment variables change](build-once.svg)

The **image** packs your jar, the exact Java version, the time zone and every library. You build it **once**, test **that** image, and promote the **same digest** to production. What changes between environments is **configuration** (environment variables, secrets), never the image.

## 4. What happens on `docker run`

```widget
{ "type": "flow", "src": "docker-run-flow.json" }
```

```bash
docker version                   # Client AND Server: two programs
ls -l /var/run/docker.sock       # the socket the CLI talks to
sudo usermod -aG docker $USER    # use docker without sudo (re-login!)
```

> ⚠️ Access to `docker.sock` is practically **root access** to the host. Don't mount it into containers unless you really know why.

## 5. When to use which

| Use a VM when… | Use a container when… |
| --- | --- |
| You need another OS (Windows, another kernel) | You package your own services (Spring Boot, Node…) |
| You need strong isolation between tenants | You want fast, repeatable deployments |
| You run legacy software that expects a full machine | You want dev = test = prod |
| You manage the machine itself | You scale many small instances (Kubernetes, ECS) |

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| "A container is a lightweight VM" | It's a **process** with namespaces + cgroups |
| Building a different image per environment | One image; change **env vars** per environment |
| No memory limit (`--memory`) | Always limit, and size the JVM for it |
| Running everything as root in the container | A non-root `USER` (see *Registries & Security*) |
| Mounting `/var/run/docker.sock` "because a tutorial did" | Only for tools that truly need it |

## Key takeaways

- VM = **emulated computer** with its own OS; container = **isolated process** sharing the host kernel.
- **Namespaces** isolate what it sees, **cgroups** limit what it uses.
- Containers are **small and fast**; VMs isolate **more strongly**. In the cloud you use both.
- The `docker` CLI is a **client** of the **daemon** (`dockerd` → containerd → runc → kernel).
- **Build once**, run the **same image** everywhere; only configuration changes.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
