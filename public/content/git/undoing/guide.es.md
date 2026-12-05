# Deshacer cambios

> **En una frase:** casi todo en Git se puede deshacer: **`restore`** descarta o saca del stage cambios en archivos, **`commit --amend`** arregla el último commit, **`reset`** mueve tu rama hacia atrás (solo para commits **locales**), **`revert`** añade un commit nuevo que anula uno **compartido**, y **`reflog`** encuentra commits que creías perdidos.

## 1. Elige la herramienta correcta

![Un mapa de seis situaciones al comando correcto: restore, restore --staged, commit --amend, reset, revert y reflog](undo-map.es.svg)

> 🔑 **La única pregunta que importa:** *¿alguien más tiene este commit?*
> - **No** (solo en tu portátil) → puedes reescribirlo: `amend`, `reset`, `rebase`.
> - **Sí** (subido a `main` o a una rama compartida) → **no lo reescribas**: `revert`.

## 2. Deshacer cambios en archivos

```bash
git restore src/App.java            # ⚠ descarta mis cambios (vuelve al último commit)
git restore .                       # ⚠ descarta TODOS los cambios del directorio de trabajo
git restore --staged src/App.java   # saca del stage, pero conserva el cambio
git restore --source=HEAD~2 pom.xml # trae la versión de hace 2 commits
git clean -n                        # lista los archivos sin seguimiento que se borrarían
git clean -fd                       # ⚠ borra archivos y carpetas sin seguimiento
```

> `git status` te dice estos comandos: ¡léelo! (Formas antiguas: `git checkout -- file`, `git reset HEAD file`.)

## 3. Arreglar el último commit

```bash
git commit --amend -m "Add password reset endpoint"   # mensaje nuevo
git add Forgotten.java
git commit --amend --no-edit                          # añade el archivo olvidado
```

`--amend` **reemplaza** el último commit por uno nuevo. Bien antes del push; en una rama ya subida solo si es **solo tuya** (luego `--force-with-lease`).

## 4. `git reset`: mover la rama hacia atrás

![git reset HEAD~1 mueve main de C a B; --soft conserva los cambios en staging, --mixed los conserva en el directorio de trabajo, --hard los borra](reset-modes.es.svg)

```bash
git reset --soft HEAD~1    # deshace el commit, cambios PREPARADOS (rehacer el commit)
git reset HEAD~1           # --mixed (por defecto): conserva los cambios, sin preparar
git reset --hard HEAD~1    # ⚠ deshace el commit Y borra los cambios
git reset --hard origin/main   # ⚠ deja mi rama idéntica al remoto
```

| Modo | La rama retrocede | Staging | Tus archivos |
| --- | --- | --- | --- |
| `--soft` | ✅ | se conserva | se conservan |
| `--mixed` (por defecto) | ✅ | se vacía | se conservan |
| `--hard` | ✅ | se vacía | **⚠ se borran** |

> ⚠ **`--hard` + cambios sin commit = perdidos para siempre.** Ejecuta `git status` (o `git stash`) antes.

## 5. `git revert`: deshacer un commit compartido de forma segura

![reset --hard B quita el commit C de la rama reescribiendo el historial; revert C añade un commit nuevo que aplica los cambios contrarios y mantiene el historial intacto](revert-vs-reset.es.svg)

```bash
git revert a1b2c3d           # commit nuevo "Revert 'Add discount rule'"
git revert -m 1 <merge-id>   # deshacer un commit de merge (conserva el lado de main)
git revert --no-commit A..B  # deshacer un rango, luego un solo commit
```

**¿Commit malo en `main` en producción?** `git revert`, pull request, despliegue. No se rompe el historial de nadie.

## 6. `git reflog`: la red de seguridad

Git **no borra los commits inmediatamente**. Después de un `reset`, un `rebase` o `git branch -D`, los commits solo quedan *inalcanzables*, y el **reflog** los recuerda (≈ 90 días, solo local).

```widget
{ "type": "flow", "src": "reflog-flow.json" }
```

```bash
git reflog
# e4f5a6b HEAD@{0}: reset: moving to HEAD~3
# 9c8d7e6 HEAD@{1}: commit: Add email notification   ← antes del accidente
git branch rescue 9c8d7e6      # lo más seguro: guárdalo en una rama nueva
git reset --hard 9c8d7e6       # o mueve la rama actual de vuelta allí
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| `reset --hard` con trabajo sin commit | Primero `git status`; `git stash` si dudas |
| `reset` + force push en `main` | `git revert` + push normal |
| Amend de un commit que otros ya descargaron | Un commit nuevo, o revert |
| `git clean -fd` sin mirar | Primero `git clean -n` (simulación) |
| Borrar el repo y clonarlo de nuevo | `git reflog`: los commits siguen ahí |
| Creer que reflog guarda cambios sin commit | Solo recuerda **commits**: haz commit seguido |

## Puntos clave

- Archivos: **`restore`** (descartar) y **`restore --staged`** (sacar del stage).
- Último commit: **`commit --amend`**.
- Commits locales: **`reset`** `--soft` / `--mixed` / `--hard` (⚠ borra archivos).
- Commits compartidos: **`revert`**: añade un commit "contrario", no reescribe nada.
- Commits perdidos: **`reflog`** + `git branch rescue <id>`.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
