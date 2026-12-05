# Filesystem & Navigation

> **In one sentence:** in Linux **everything hangs from one root, `/`** (there is no `C:` or `D:`); you move around with **`cd`**, look with **`ls`** and **`find`**, and point to files with **absolute paths** (`/var/log/app.log`) or **relative paths** (`../logs/app.log`).

## 1. One tree, one root

![Everything hangs from a single root /: home for users, etc for configuration, var for logs and data, opt for extra apps, tmp for temporary files, usr and bin for programs, proc and dev for the kernel and devices](tree.svg)

> 💡 **"Everything is a file"**: disks (`/dev/sda`), kernel info (`/proc/cpuinfo`), even the black hole `/dev/null` (`command > /dev/null` throws the output away).

A typical Java service on a server:

| What | Where |
| --- | --- |
| The jar | `/opt/shop/shop.jar` |
| Configuration | `/etc/shop/application.yml` |
| Logs | `/var/log/shop/` |
| Data | `/var/lib/shop/` |
| The systemd unit | `/etc/systemd/system/shop.service` |

## 2. Paths

![You are in /home/jairo/app/src; the log file can be reached with the absolute path /home/jairo/app/logs/app.log or the relative path ../logs/app.log](paths.svg)

```bash
pwd                      # /home/jairo/app/src   (print working directory)
cd ..                    # up one level → /home/jairo/app
cd logs                  # relative → /home/jairo/app/logs
cd /var/log              # absolute
cd ~  (or just: cd)      # home → /home/jairo
cd -                     # back to the previous folder
```

> 🔑 In **scripts, cron jobs and systemd units**, always use **absolute paths**: they don't know "where you are".

## 3. Looking around

![An ls -lh listing with a directory, a jar file and a symbolic link, with each column labelled: type and permissions, links, owner, group, size, date and name](ls-long.svg)

```bash
ls                 # names
ls -lh             # long format, human sizes
ls -la             # include hidden files (.env, .git, .bashrc)
ls -lhtr           # sorted by time, newest at the bottom
tree -L 2          # tree view, 2 levels (install "tree")
file shop.jar      # what kind of file is this?
stat shop.jar      # all the metadata
```

## 4. Creating, copying, moving, deleting

```bash
mkdir -p releases/2.3.1          # create (with parents)
touch notes.txt                  # create an empty file (or update its date)
cp shop.jar shop.jar.bak         # copy a file
cp -r config/ config-backup/     # copy a folder (recursive)
mv shop-2.3.1.jar releases/      # move…
mv old-name.txt new-name.txt     # …or rename
rm notes.txt                     # delete a file ⚠ no trash bin
rm -r old-release/               # delete a folder ⚠⚠
rm -ri old-release/              # ask before each file
ln -s releases/2.3.1 current     # symbolic link: "current" → that release
```

> ⚠️ **`rm -rf` has no undo.** Run `pwd` and `ls` on the exact path first. Never `rm -rf $DIR/` if `$DIR` could be empty (it becomes `rm -rf /`).

## 5. Finding things

```bash
find /var/log -name "*.log"                 # by name (quote the pattern!)
find . -type f -name "*.yml"                # only files
find /opt -type d -name "config"            # only folders
find /var/log -size +100M                   # bigger than 100 MB
find /tmp -mtime +7                         # modified more than 7 days ago
find /tmp -name "*.tmp" -mtime +7 -delete   # ⚠ find + delete (run without -delete first!)
which java; whereis java                    # where is a program?
locate application.yml                      # fast search in an index (updatedb)
```

## 6. Disk space

```bash
df -h                          # free space per disk (disk free)
du -sh /var/log                # size of one folder (disk usage)
du -sh /var/* | sort -h        # which folder is the biggest?
du -ah . | sort -h | tail -10  # the 10 biggest things here
```

```widget
{ "type": "flow", "src": "disk-flow.json" }
```

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| Relative paths in scripts and cron jobs | Absolute paths |
| `rm -rf` without checking `pwd` | `pwd`, `ls <path>`, then delete |
| `find . -name *.log` (unquoted) | `find . -name "*.log"` |
| `rm` of a log the app still has open | `truncate -s 0 file.log` (or restart the app) |
| Putting your app in `/tmp` | `/opt/app` (code) and `/var/lib/app` (data) |
| Thinking `du` and `df` are the same | `df` = per disk, `du` = per folder |

## Key takeaways

- One tree from **`/`**: config in **`/etc`**, logs in **`/var/log`**, apps in **`/opt`**, users in **`/home`** (`~`).
- **Absolute** paths start with `/`; **relative** ones start where you are (`.`, `..`, `~`, `cd -`).
- `ls -lh` shows type, permissions, owner, group, size, date and name; `-a` shows hidden files.
- `mkdir -p`, `cp -r`, `mv`, `rm` (no undo!), `ln -s`.
- `find` searches by name, type, size and age; `df -h` and `du -sh` find what fills the disk.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
