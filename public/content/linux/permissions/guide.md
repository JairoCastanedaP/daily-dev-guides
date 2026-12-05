# Users & Permissions

> **In one sentence:** every file has an **owner**, a **group** and three sets of permissions (**read, write, execute**) for the **owner**, the **group** and **everyone else**; you change them with **`chmod`** and **`chown`**, do admin tasks with **`sudo`**, and the golden rule is **least privilege**: give exactly what's needed, never `777`.

## 1. Users and groups

```bash
whoami                  # jairo
id                      # uid=1001(jairo) gid=1001(jairo) groups=1001(jairo),27(sudo),998(docker)
groups                  # jairo sudo docker
cat /etc/passwd | tail -3   # the users (system users like shop, nginx, postgres too)
getent group shop       # who is in the group shop
```

| Kind of user | Example | Used for |
| --- | --- | --- |
| **root** (uid 0) | `root` | Full control: ignores permissions ⚠ |
| **Human users** | `jairo`, `maria` | People who log in |
| **System / service users** | `shop`, `nginx`, `postgres` | Run one service, can't log in |

## 2. Reading permissions

![The permission string -rwxr-x--- split into type, owner rwx, group r-x and others none; with r=4, w=2, x=1 each trio adds up to 7, 5 and 0, so the octal mode is 750](decode.svg)

![A config file with mode 640 owned by user shop and group shop: the owner can read and write, jairo in the shop group can only read, maria outside the group gets permission denied](who-can.svg)

## 3. What r, w, x mean, and the modes you'll use

![r, w and x mean different things on files and directories; the usual modes are 644 for files, 755 for scripts and folders, 600 and 700 for private things, 640 for group-readable config, and 777 should be avoided](modes.svg)

## 4. `chmod`: change the permissions

```bash
chmod 644 application.yml        # octal: rw-r--r--
chmod 750 deploy.sh              # rwxr-x---
chmod +x deploy.sh               # add execute for everyone (u, g and o)
chmod u+x,g-w file               # symbolic: u/g/o/a  +/-/=  r/w/x
chmod -R g+rX /opt/shop          # recursive; X = x only on folders (and already-executable files)
chmod 600 ~/.ssh/id_ed25519      # private key: only me
chmod 700 ~/.ssh
```

## 5. `chown`: change the owner

```bash
sudo chown shop app.log                 # new owner
sudo chown shop:shop app.log            # owner and group
sudo chown -R shop:shop /var/log/shop   # recursively
sudo chgrp developers report.csv        # only the group
```

> Only **root** can give a file to another user (`chown`); as the owner you can change its mode (`chmod`).

## 6. `sudo`: admin powers, one command at a time

```bash
sudo systemctl restart shop        # run ONE command as root (asks for YOUR password)
sudo -u shop ./check-config.sh     # run as another user (great for testing permissions)
sudo -i                            # a root shell ⚠ (use rarely; exit when done)
sudo usermod -aG docker jairo      # add jairo to the docker group (-a = append!)
sudo useradd -r -s /usr/sbin/nologin shop   # create a service user that can't log in
sudo visudo                        # edit sudo rules safely
```

> ⚠️ `usermod -G docker jairo` **without `-a`** removes jairo from all other groups. New groups apply at the **next login** (`newgrp docker` for the current shell).

## 7. "Permission denied": fix it properly

```widget
{ "type": "flow", "src": "denied-flow.json" }
```

## 8. Least privilege for a Java service

| Thing | Owner:group | Mode |
| --- | --- | --- |
| `/opt/shop/shop.jar` | `root:shop` | `640` (the app reads it, can't change it) |
| `/etc/shop/application.yml` (with secrets) | `root:shop` | `640` |
| `/var/log/shop/` | `shop:shop` | `750` |
| The process | runs as **`shop`** | never as root |

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| `chmod 777` to "fix" an error | Find who needs access; `chown` / group / minimum `chmod` |
| Running the app as `root` | A dedicated service user |
| `sudo` before every command out of habit | Only for admin tasks |
| `usermod -G group user` (no `-a`) | `usermod -aG group user` |
| SSH key with `644` | `600` for keys, `700` for `~/.ssh` |
| Forgetting `x` on the parent folders | `namei -l /full/path` |

## Key takeaways

- Three trios: **owner (u)**, **group (g)**, **others (o)**; each one **r=4, w=2, x=1** → modes like `644`, `755`, `600`, `750`.
- On folders: **r** = list, **w** = create/delete inside, **x** = enter.
- **`chmod`** changes the mode, **`chown`** the owner/group, **`sudo`** runs one command as root.
- Services run as **their own unprivileged user**.
- **Least privilege**: never `777`; find the real cause of "Permission denied".

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
