# Git avanzado

> **En una frase:** cinco herramientas para situaciones reales: **`stash`** pone el trabajo sin terminar en una estantería, **`cherry-pick`** copia un commit a otra rama, **`bisect`** encuentra el commit que introdujo un bug mediante búsqueda binaria, los **tags** dan nombres fijos a los releases, y los **hooks** ejecutan scripts automáticamente al hacer commit o push.

## 1. `git stash`: "sujétame esto un segundo"

Estás a mitad de una funcionalidad y necesitas cambiar de rama **ya**, pero no quieres un commit "WIP".

![git stash guarda los cambios sin commit en una pila y limpia el directorio de trabajo para que puedas cambiar de rama; git stash pop trae de vuelta la última entrada](stash.es.svg)

```bash
git stash push -u -m "login form half done"   # -u: incluye archivos sin seguimiento
git stash list                                # stash@{0}: On feature/login: login form half done
git stash show -p stash@{0}                   # ver qué contiene
git stash pop                                 # aplica el último y lo quita de la pila
git stash apply stash@{1}                     # aplica, pero lo conserva en la pila
git stash drop stash@{1}                      # borra una entrada
git stash branch feature/cache stash@{1}      # convierte un stash en una rama nueva
```

> 💡 Los stashes son **locales** y fáciles de olvidar. Para algo más largo que una pausa para el café, un commit WIP en tu propia rama (con amend después) es más seguro.

## 2. `git cherry-pick`: copiar un commit

![En main ejecutas git cherry-pick F para copiar solo el arreglo F de la rama feature, creando F prima en main mientras D y E se quedan en feature](cherry-pick.es.svg)

```bash
git switch release/1.9          # 1. ve a la rama que RECIBE el commit
git cherry-pick a1b2c3d         # 2. cópialo (commit nuevo, id nuevo)
git cherry-pick -x a1b2c3d      # añade "(cherry picked from commit a1b2c3d)" al mensaje
git cherry-pick A..B            # un rango (sin incluir A)
# ¿conflicto? arregla → git add → git cherry-pick --continue   (o --abort)
```

**Buenos usos:** llevar un arreglo a un release antiguo (backport), rescatar un commit de una rama abandonada.
**Mal uso:** mover funcionalidades enteras entre ramas (para eso está merge; acabarás con commits duplicados).

## 3. `git bisect`: encontrar el commit que lo rompió

"Funcionaba en v1.4. Ahora no. Hay 300 commits en medio." No los leas todos: **búsqueda binaria**.

![Entre un commit bueno y uno malo, git bisect saca el commit del medio, lo marcas como good o bad, y el rango se reduce a la mitad en cada ronda hasta encontrar el primer commit malo](bisect.es.svg)

```widget
{ "type": "flow", "src": "bisect-flow.json" }
```

```bash
git bisect start
git bisect bad                 # el commit actual está roto
git bisect good v1.4           # este funcionaba
# Git saca un commit del medio → pruébalo →
git bisect good                # o: git bisect bad   (git bisect skip si no se puede probar)
# … repite … → "a1b2c3d is the first bad commit"
git bisect reset               # vuelve a donde estabas

# ⚡ automático: el script devuelve 0 = good, distinto de 0 = bad
git bisect run ./mvnw -q -Dtest=PdfExportTest test
```

| Commits en el rango | Pasos necesarios |
| --- | --- |
| 16 | 4 |
| 300 | ~9 |
| 1.000 | ~10 |

## 4. Tags: nombres para los releases

Un **tag** es una etiqueta que **nunca se mueve** (a diferencia de una rama). Úsalos para marcar versiones.

```bash
git tag -a v2.0.0 -m "Version 2.0.0"   # anotado: autor, fecha, mensaje ✅ para releases
git tag v2.0.0-rc1                     # ligero: solo un nombre
git tag -l "v2.*"                      # listar
git show v2.0.0                        # qué contiene
git push origin v2.0.0                 # ⚠ los tags NO se suben por defecto
git push --follow-tags                 # sube commits + sus tags anotados
git switch -c fix-1.9 v1.9.0           # crear una rama desde una versión antigua
git tag -d v2.0.0-rc1 && git push origin --delete v2.0.0-rc1
```

> **Versionado semántico:** `MAJOR.MINOR.PATCH`: `2.0.0` → cambio incompatible, `2.1.0` → funcionalidad nueva, `2.1.1` → arreglo de bug.

## 5. Hooks: automatización en tu portátil

Los **hooks** son scripts en `.git/hooks/` que Git ejecuta en ciertos momentos. Si un hook `pre-*` termina con error, la acción se **cancela**.

| Hook | Cuándo | Uso típico |
| --- | --- | --- |
| `pre-commit` | antes de crear el commit | formatear, lint, bloquear secretos |
| `commit-msg` | después de escribir el mensaje | comprobar el formato (`feat: …`, id del ticket) |
| `pre-push` | antes del push | ejecutar pruebas rápidas |
| `post-merge` / `post-checkout` | después de merge / switch | instalar dependencias |

```bash
# .git/hooks/commit-msg   (chmod +x)
#!/bin/sh
grep -qE '^(feat|fix|docs|refactor|test|chore)(\(.+\))?: .+' "$1" || {
  echo "✖ Use Conventional Commits, e.g. 'feat: add password reset'"; exit 1; }
```

`.git/hooks` **no se versiona**. Para compartir hooks con el equipo: `git config core.hooksPath .githooks` (carpeta en el repo), o herramientas como **Husky** (JS), **pre-commit** (Python) o los plugins de **Maven/Gradle**. Los hooks se pueden saltar con `--no-verify`, así que el **CI** debe seguir revisándolo todo.

## 6. Más herramientas que vale la pena conocer

| Comando | Para qué |
| --- | --- |
| `git blame -L 40,60 File.java` | quién cambió por última vez cada línea, y en qué commit |
| `git log -S "calculateTax" --oneline` | commits que añadieron o quitaron ese texto |
| `git log -p --follow File.java` | historial completo de un archivo, incluso tras renombrarlo |
| `git worktree add ../hotfix main` | un segundo directorio de trabajo en otra rama, a la vez |
| `git switch -` | volver a la rama anterior |

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Stashes olvidados durante semanas | `git stash list`; usa un commit WIP para pausas largas |
| `git stash` sin `-u` y archivos nuevos que se quedan | `git stash -u` |
| Cherry-pick de funcionalidades enteras | Haz merge de la rama |
| Bisect a mano cuando existe una prueba | `git bisect run <comando de prueba>` |
| Olvidar subir los tags | `git push origin v2.0.0` o `--follow-tags` |
| Confiar en los hooks como única revisión | Los hooks se pueden saltar: el CI es la verdadera barrera |

## Puntos clave

- **stash**: estantería para el trabajo sin terminar (`push -u`, `list`, `pop`, `apply`).
- **cherry-pick**: copiar commits sueltos (backports); ponte en la rama que recibe.
- **bisect**: búsqueda binaria del primer commit malo; automatízalo con `bisect run`.
- **tags**: nombres fijos para versiones; anotados para releases; súbelos explícitamente.
- **hooks**: automatización local (`pre-commit`, `commit-msg`, `pre-push`); compártelos con `core.hooksPath`, respáldalos con CI.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
