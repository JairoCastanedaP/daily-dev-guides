# Remotos y pull requests

> **En una frase:** un **remoto** (normalmente `origin`, en GitHub) es la copia compartida del repositorio; haces **`fetch`** para ver qué hicieron los demás, **`pull`** para traerlo a tu rama, **`push`** para compartir tus commits, y tu trabajo llega a `main` mediante un **pull request** revisado.

## 1. Local y remoto

![Tu portátil tiene un directorio de trabajo, un main local y origin/main; git push envía commits al main de GitHub, git fetch actualiza origin/main, y git pull es fetch más merge](local-remote.es.svg)

```bash
git clone git@github.com:team/shop.git     # copia completa + un remoto llamado origin
git remote -v                              # lista los remotos y sus URLs
git remote add upstream <url>              # agrega otro (común con forks)
```

| Comando | Qué hace | ¿Cambia tus archivos? |
| --- | --- | --- |
| `git fetch` | Descarga los commits nuevos y actualiza `origin/*` | ❌ Nunca: siempre es seguro |
| `git pull` | `fetch` + `merge` en tu rama actual | ✅ |
| `git pull --rebase` | `fetch` + repite tus commits encima (historial lineal) | ✅ |
| `git push` | Envía tus commits a la rama remota | ❌ (cambia el remoto) |

> `origin/main` es un **marcador**: dónde estaba `main` en GitHub en tu **último fetch**. No está en vivo.

## 2. Adelante, atrás, divergentes

![Adelante por 2: solo push. Atrás por 2: pull (fast-forward). Divergentes: ambos tienen commits nuevos, así que haz pull para combinarlos y luego push](ahead-behind.es.svg)

```bash
git fetch
git status                  # Your branch is ahead of 'origin/main' by 2 commits.
git log --oneline main..origin/main    # lo que ellos tienen y yo no
git log --oneline origin/main..main    # lo que yo tengo y ellos no
```

## 3. Subir una rama

```bash
git switch -c feature/password-reset
# … commits …
git push -u origin feature/password-reset   # la primera vez: -u enlaza la rama local y la remota
git push                                    # después, solo push
git push origin --delete feature/password-reset   # borra la rama remota
```

## 4. Cuando tu push es rechazado

```widget
{ "type": "flow", "src": "rejected-flow.json" }
```

> ⚠ **Nunca hagas `git push --force` a una rama compartida**: borra los commits de otras personas. Si reescribiste **tu propia** rama (después de un rebase), usa **`git push --force-with-lease`**, que se niega si alguien más hizo push mientras tanto.

## 5. El flujo de pull request

![Siete pasos: crear una rama, hacer commits, push con -u, abrir un pull request, revisión y CI, merge a main y limpiar; si piden cambios se vuelve a commit y push](pr-flow.es.svg)

**Un buen pull request:**
- **Pequeño y enfocado**: un solo propósito, idealmente menos de ~400 líneas cambiadas.
- Un **título** como el asunto de un commit, y una **descripción**: qué, por qué, cómo probarlo, capturas si es de interfaz.
- Enlazado al **issue/ticket**.
- **CI en verde** antes de pedir revisión; responde cada comentario (corrígelo o explica).

**Opciones de merge en GitHub:**

| Opción | Resultado |
| --- | --- |
| **Create a merge commit** | Todos los commits + un commit de merge |
| **Squash and merge** | Todo el PR se vuelve **un** commit en main (historial limpio) |
| **Rebase and merge** | Cada commit se repite sobre main, sin commit de merge |

## 6. Forks (código abierto)

Cuando no puedes hacer push a un repositorio: haz un **fork** (tu copia en GitHub), clona tu fork, agrega el original como `upstream`, sube las ramas a tu fork y abre el pull request **desde tu fork hacia el original**. Mantén tu fork al día con `git fetch upstream` + `git merge upstream/main`.

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| `git push --force` después de un rechazo | `git pull --rebase`, probar, push |
| Empezar a trabajar sin hacer pull | `git switch main && git pull`, luego crea tu rama |
| Confiar en `git status` sin hacer fetch | Primero `git fetch` |
| Pull requests enormes que mezclan todo | PRs pequeños con un propósito |
| Sin descripción ("ver el código") | Qué, por qué, cómo probarlo |
| Subir secretos | `.gitignore`; si se subieron, **rótalos** |

## Puntos clave

- `origin` = el remoto compartido; `origin/main` = tu última vista descargada de él.
- **fetch** = mirar (seguro); **pull** = fetch + merge/rebase; **push** = compartir.
- Push rechazado → **pull (rebase)**, resolver, probar, push. Nunca fuerces en ramas compartidas.
- El trabajo llega a `main` mediante **pull requests pequeños, descritos y revisados**, con el CI en verde.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
