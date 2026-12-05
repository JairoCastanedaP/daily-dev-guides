# Linux & the Shell

> **In one sentence:** **Linux** is the operating system that runs most servers, containers and clouds; you control it through a **shell** (usually **bash**) where you type **commands** like `ls -l /var/log`: a **command**, its **options** and its **arguments**.

## 1. Why a Java developer needs Linux

Your code runs on your laptop for a few hours a day, but it runs **on Linux 24/7**:
- **Servers** (on-premise, AWS EC2) → almost always Linux.
- **Docker** images → a small Linux inside (Alpine, Debian, Ubuntu).
- **Kubernetes**, **CI pipelines** (GitHub Actions, Jenkins) → Linux.

When something fails in production, you'll be **in a terminal**, without a mouse, reading logs. This section prepares you for that moment.

## 2. Linux in layers

![Four nested layers: hardware at the bottom, the Linux kernel that controls it, the shell that reads your commands, and you with your programs on top](layers.svg)

| Layer | What it is | Example |
| --- | --- | --- |
| **Kernel** | The core: controls CPU, memory, disks, network, processes | Linux 6.x |
| **Shell** | A program that reads your commands and asks the kernel to run them | `bash`, `zsh`, `sh` |
| **Terminal** | The window that shows the shell | GNOME Terminal, Windows Terminal, iTerm |
| **Distribution** | Kernel + tools + package manager + defaults | Ubuntu, RHEL, Alpine |

> 💡 On Windows you can get a real Linux with **WSL** (`wsl --install`); on macOS the terminal is very similar (zsh, Unix commands).

## 3. Distributions

![Three distribution families: Debian with Ubuntu using apt, Red Hat with RHEL, Rocky, Fedora and Amazon Linux using dnf, and Alpine using apk](distros.svg)

```bash
cat /etc/os-release        # which distribution am I on?
uname -r                   # kernel version
sudo apt update && sudo apt install -y openjdk-21-jdk   # Ubuntu / Debian
sudo dnf install -y java-21-openjdk                     # RHEL / Rocky / Amazon Linux
apk add openjdk21                                       # Alpine (inside Docker)
```

## 4. Reading the terminal

![The prompt jairo@api-prod-1:~/app$ shows user, machine, current folder and user type; the command ls -l -a --human-readable /var/log has a command, options and an argument](anatomy.svg)

```bash
whoami          # jairo        → who am I?
hostname        # api-prod-1   → on which machine?
pwd             # /home/jairo/app → where am I?
date; uptime    # what time is it, how long has it been running?
```

> 🔑 **Before changing anything on a server: who am I, where am I, on which machine?** `whoami`, `pwd`, `hostname`.

## 5. What happens when you press Enter

```widget
{ "type": "flow", "src": "enter-flow.json" }
```

```bash
which java          # /usr/bin/java → where the shell found it
type cd             # cd is a shell builtin
echo $PATH          # /usr/local/bin:/usr/bin:/bin:...
ls /does-not-exist; echo $?    # 2 → error exit code
```

## 6. Getting help (don't guess!)

| Command | What you get |
| --- | --- |
| `ls --help` | Short summary of the options |
| `man ls` | The full manual (`/word` to search, `q` to quit) |
| `tldr ls` | Practical examples (install `tldr` first) |
| `apropos disk` | Commands related to a word |

## 7. Keyboard shortcuts that save hours

| Keys | Effect |
| --- | --- |
| `Tab` / `Tab Tab` | Autocomplete / show options |
| `↑` `↓` | Previous / next command |
| `Ctrl+R` | Search your command history (type part of it) |
| `Ctrl+C` | Stop the running command |
| `Ctrl+L` or `clear` | Clear the screen |
| `Ctrl+A` / `Ctrl+E` | Go to the start / end of the line |
| `Ctrl+D` | Exit the shell (log out) |
| `!!` | Repeat the last command (`sudo !!` = again, as root) |

```bash
history | tail -20    # your last 20 commands
```

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| Copy-pasting commands from the internet without reading them | Understand each part first (`--help`, `man`) |
| Working as `root` all the time | Normal user + `sudo` only when needed |
| `LS`, `Cd`, `file.TXT` | Linux is **case-sensitive** |
| Spaces in names without quotes: `cd My Docs` | `cd "My Docs"` or `cd My\ Docs` |
| Not checking which server you're on | `hostname` before anything destructive |
| Downloading `.deb`/`.rpm` from random sites | The package manager (`apt`, `dnf`) |

## Key takeaways

- **Kernel** = core of the OS; **shell** = reads your commands; **distribution** = kernel + tools + package manager.
- A command line = **command + options + arguments**, separated by spaces; everything is **case-sensitive**.
- The prompt tells you **user@host:folder** and `$` (user) or `#` (root).
- The shell finds programs through **`$PATH`**; **exit code 0** = success.
- `--help`, `man`, **Tab** and **Ctrl+R** are your best friends.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
