# Git del día a día

> **En una frase:** tu ciclo diario es **editar → `git status` → `git diff` → `git add` → `git commit`**, con commits pequeños que hacen **una sola cosa** y mensajes que explican el **por qué**; `.gitignore` deja fuera la basura y los secretos, y `git log` / `git show` te permiten leer el historial.

## 1. ¿Dónde estoy? `git status`

![Un archivo pasa de Sin seguimiento a Preparado con git add, a Sin cambios con git commit, a Modificado al editarlo, y de vuelta a Preparado con git add; git restore descarta cambios](lifecycle.es.svg)

```bash
git status            # explicación completa (ideal mientras aprendes)
git status -s         # corto:  ?? new.txt   M  staged.js   M modified.css
```

| `git status -s` | Significado |
| --- | --- |
| `??` | Sin seguimiento (archivo nuevo) |
| `A ` | Archivo nuevo, preparado |
| `M ` (columna izquierda) | Modificado y **preparado** |
| ` M` (columna derecha) | Modificado, **sin preparar** |
| `MM` | Preparado y luego modificado otra vez |
| `D ` | Borrado |

## 2. ¿Qué cambié? `git diff`

![Tres columnas: directorio de trabajo, área de preparación y HEAD; git diff compara las dos primeras, git diff --staged las dos últimas, git diff HEAD la primera y la última](diffs.es.svg)

```bash
git diff                     # directorio de trabajo vs. área de preparación
git diff --staged            # área de preparación vs. último commit (lo que estás por guardar)
git diff HEAD                # todo desde el último commit
git diff main..feature       # entre dos ramas
```

## 3. Elegir qué guardar: `git add`

```bash
git add login.html           # un archivo
git add src/                 # una carpeta
git add .                    # todo en la carpeta actual (¡revisa el status primero!)
git add -p                   # de forma interactiva, pieza por pieza (hunks): y = sí, n = no, s = dividir
git restore --staged app.js  # quitar de la preparación, conservando los cambios
git restore app.js           # ⚠ DESCARTA los cambios locales (no se puede deshacer)
git rm old.txt / git mv a.txt b.txt   # borrar / renombrar y dejarlo preparado
```

## 4. Guardar: `git commit`

```bash
git commit -m "Add email validation to the sign-up form"
git commit                   # abre tu editor para asunto + cuerpo
git commit -am "…"           # prepara todos los archivos seguidos MODIFICADOS y hace commit (no los nuevos)
```

![Un buen mensaje de commit: un asunto en imperativo de menos de 50 caracteres, una línea en blanco, un cuerpo que explica el por qué y Closes #142; los malos ejemplos "fix", "changes", "WIP asdf" aparecen tachados](commit-message.es.svg)

**Reglas para buenos commits:**
1. **Un commit = un propósito** (un arreglo, una funcionalidad, una refactorización), nunca los tres.
2. **Asunto en imperativo**, ≤ 50 caracteres, sin punto: "Fix…", "Add…", "Remove…".
3. **El cuerpo explica el *por qué*** cuando no es obvio. El diff ya muestra el *cómo*.
4. Haz commit **seguido**: los commits pequeños son más fáciles de revisar, encontrar y revertir.

> Muchos equipos usan **Conventional Commits**: `feat: add price filter`, `fix: handle empty cart`, `docs: …`, `refactor: …`.

> 💡 Escribe los mensajes en **inglés**: es la convención en casi todos los equipos, y es una excelente práctica diaria de escritura.

## 5. Leer el historial

```bash
git log                              # completo
git log --oneline --graph --all      # compacto, con ramas
git log -p -- src/cart.js            # commits (con diffs) que tocaron un archivo
git log --author="Ana" --since="2 weeks ago"
git show e5f6a7b                     # un commit: mensaje + diff
git blame src/cart.js                # quién cambió por última vez cada línea (y en qué commit)
```

## 6. Una sesión típica

```widget
{ "type": "flow", "src": "daily-flow.json" }
```

## 7. .gitignore

```gitignore
# salida del build y dependencias
target/
build/
node_modules/

# archivos del IDE y del sistema
.idea/
.vscode/
.DS_Store

# secretos y configuración local
.env
*.log
application-local.yml
```

- Patrones: `*.log` (cualquier .log), `build/` (una carpeta), `!keep.log` (excepción), `/root-only.txt`.
- `.gitignore` no afecta archivos **ya seguidos**: ejecuta primero `git rm --cached archivo`.
- ¿Hiciste commit de un secreto y lo subiste? **Rótalo**: quitarlo del último commit no lo elimina del historial.

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| `git add .` sin mirar | Primero `git status` + `git diff`, o `git add -p` |
| Commits gigantes que mezclan arreglos, funcionalidades y formato | Un propósito por commit |
| Mensajes como "fix", "changes", "update" | Imperativo, específico, ≤ 50 caracteres |
| `git restore` sobre trabajo que querías | Se pierde; haz commit o stash primero |
| Olvidar el `.gitignore` hasta que se sube `node_modules` | Créalo en el primer commit |
| `git commit -am` esperando que incluya archivos nuevos | `-a` solo prepara archivos ya seguidos |

## Puntos clave

- Ciclo: **status → diff → add → commit**, varias veces al día.
- `git diff` = cambios sin preparar; **`git diff --staged`** = lo que estás por guardar.
- `git add -p` arma commits enfocados; `git restore` descarta, `git restore --staged` quita de la preparación.
- Mensajes: **imperativo**, asunto corto, el cuerpo explica el **por qué**.
- `.gitignore` para la salida del build, archivos del IDE y **secretos**.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
