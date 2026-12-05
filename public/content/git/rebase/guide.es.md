# Rebase e historial limpio

> **En una frase:** **`git rebase`** toma tus commits y **los repite encima de otro commit** (normalmente el último `main`), dando un **historial en línea recta**; **`rebase -i`** te permite **unir, renombrar, reordenar o borrar** commits antes de un pull request; y la **regla de oro** es **nunca hacer rebase de commits que alguien más ya tiene**.

## 1. Merge vs. rebase

Ambos traen el último `main` a tu rama feature. El **código** termina igual; el **historial** se ve distinto.

![Ambos parten de main con el commit C y feature con D y E; merge los une con un commit de merge M, rebase repite D y E después de C como commits nuevos D' y E' en línea recta](merge-vs-rebase.es.svg)

```bash
git switch feature/password-reset
git rebase main          # repite mis commits encima del último main
```

| | `git merge main` | `git rebase main` |
| --- | --- | --- |
| Historial | Historial real + un commit de merge | Una línea recta |
| Tus commits | Sin cambios | **Reemplazados por copias nuevas** (ids nuevos) |
| Conflictos | Se resuelven una vez, en el commit de merge | Se resuelven **commit por commit** |
| ¿Seguro en ramas compartidas? | ✅ Sí | ❌ No |

## 2. Qué hace rebase, paso a paso

```widget
{ "type": "flow", "src": "rebase-flow.json" }
```

```bash
# un conflicto detuvo el rebase:
git status                 # muestra los archivos en conflicto
# … edita los archivos, quita los marcadores …
git add src/LoginService.java
git rebase --continue      # sigue con el siguiente commit
git rebase --abort         # o: deja todo como estaba antes
```

> 💡 **`git pull --rebase`** = fetch + rebase de tus commits locales encima de los remotos. Se acabaron los commits "Merge branch 'main' of github.com…". Hazlo el comportamiento por defecto: `git config --global pull.rebase true`.

## 3. Rebase interactivo: ordena antes del PR

Tu rama tiene commits como *"fix typo"*, *"wip"*, *"debug logs"*. Antes de pedir revisión, ordénalos:

```bash
git rebase -i HEAD~4       # editar los últimos 4 commits
git rebase -i main         # editar todos los commits desde main
```

![La lista de tareas de git rebase -i con pick, fixup, reword y drop, convirtiendo cuatro commits desordenados en dos limpios](interactive.es.svg)

| Comando | Efecto |
| --- | --- |
| `pick` | Conservar el commit tal cual |
| `reword` | Conservarlo, pero editar el mensaje |
| `squash` | Combinar con el commit anterior, editar el mensaje combinado |
| `fixup` | Combinar con el commit anterior, **descartar** este mensaje |
| `drop` | Borrar el commit |
| `edit` | Detenerse en este commit para poder cambiarlo |

> La lista va del **más viejo al más nuevo** (al revés que `git log`). Reordena las líneas para reordenar los commits.

**Pequeños arreglos al último commit:**

```bash
git add forgotten-file.txt
git commit --amend --no-edit     # añadirlo al último commit
git commit --amend -m "Better message"
```

**Fixups planificados:**

```bash
git commit --fixup a1b2c3d        # "fixup! Add password reset endpoint"
git rebase -i --autosquash main   # Git lo pone en su sitio por ti
```

## 4. La regla de oro

![Si haces rebase de commits que un compañero ya descargó, tu historial tiene copias nuevas mientras el suyo aún tiene los originales, así que su próximo pull duplica commits](golden-rule.es.svg)

> 🟢 **Haz rebase de tu propia rama privada** todo lo que quieras, incluso después de subirla, si nadie más trabaja en ella.
> 🔴 **Nunca hagas rebase de `main`** ni de una rama que otras personas ya descargaron.

Después de hacer rebase de una rama que ya subiste, un push normal se rechaza (el historial cambió). Usa:

```bash
git push --force-with-lease     # ✅ se niega si alguien más hizo push mientras tanto
git push --force                # ❌ sobrescribe lo que haya
```

## 5. Entonces, ¿cuál?

Una política de equipo común:
1. **Tu rama feature:** `git pull --rebase` / `git rebase main` para mantenerte al día; `rebase -i` para ordenar antes del PR.
2. **El pull request:** se une con **"Squash and merge"** o **"Create a merge commit"** en GitHub.
3. **`main` y las ramas compartidas:** nunca se reescriben; protegidas contra force push.

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Hacer rebase de `main` o de una rama compartida | Rebase solo de tu propia rama; merge en las compartidas |
| `git push --force` después de un rebase | `git push --force-with-lease` |
| Entrar en pánico en medio de un conflicto | `git rebase --abort` deja todo como estaba |
| `git commit` durante un conflicto de rebase | `git add` + `git rebase --continue` |
| Hacer amend de un commit que ya está en `main` | Haz un commit nuevo (o `git revert`) |
| Miedo a perder trabajo | `git reflog` aún tiene los commits viejos (ver *Deshacer cambios*) |

## Puntos clave

- **Rebase** repite tus commits sobre una base nueva: mismos cambios, **commits nuevos**, historial recto.
- **Merge** conserva el historial real y nunca reescribe nada.
- **`rebase -i`**: `pick`, `reword`, `squash`, `fixup`, `drop`: commits limpios antes de la revisión.
- Conflicto → arregla, `git add`, `git rebase --continue` (o `--abort`).
- **Regla de oro:** nunca hagas rebase de commits que otros tienen; usa `--force-with-lease` en tu propia rama.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
