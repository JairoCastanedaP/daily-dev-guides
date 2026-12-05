# Ramas y merge

> **En una frase:** una **rama** te permite trabajar en algo sin tocar `main`; cuando está lista la **unes** de vuelta (merge), ya sea como **fast-forward** (la etiqueta solo avanza) o con un **commit de merge** que une ambos historiales, y cuando los dos lados cambiaron las mismas líneas Git te pide **a ti** resolver el **conflicto**.

## 1. ¿Por qué ramas?

Tu funcionalidad está a medias y aparece un bug urgente en producción. Sin ramas, tu código sin terminar se mezcla con el arreglo. Con ramas, cada trabajo vive en su propia línea: `main` se mantiene estable, `feature/login` guarda tu experimento, `fix/checkout-total` guarda el arreglo urgente.

![Desde el commit B, git switch -c feature/login crea una etiqueta nueva; los commits D y E mueven solo feature/login, mientras main luego recibe el commit C](branching.es.svg)

## 2. Trabajar con ramas

```bash
git branch                       # lista las ramas locales (* = actual)
git branch -a                    # también las remotas
git switch -c feature/login      # crea Y cambia (forma antigua: git checkout -b)
git switch main                  # volver a main
git branch -d feature/login      # borrar (seguro: se niega si no está unida)
git branch -D feature/login      # forzar el borrado (⚠ los commits no unidos dejan de verse)
git branch -m old-name new-name  # renombrar
```

> ⚠ Cambiar de rama con cambios sin commit: Git los lleva contigo si no hay conflicto, o se niega. Haz commit (o `git stash`) primero.

**Nombres:** `feature/123-password-reset`, `fix/456-empty-cart`, `chore/upgrade-spring` (tipo, ticket, descripción corta).

## 3. Hacer merge

```bash
git switch main               # 1. ve a la rama que RECIBE el trabajo
git merge feature/login       # 2. trae la otra rama
git merge --no-ff feature/login   # crea siempre un commit de merge (deja visible la funcionalidad en el historial)
```

![Fast-forward: main no tenía commits nuevos, así que su etiqueta solo se mueve a E. Merge de tres vías: ambas ramas avanzaron, así que Git crea el commit de merge M con padres C y E](merge-types.es.svg)

| | Fast-forward | Merge de tres vías |
| --- | --- | --- |
| Cuándo | `main` no tiene nada nuevo desde que se creó la rama | Ambas ramas tienen commits nuevos |
| Resultado | La etiqueta `main` avanza | Un nuevo **commit de merge** con **dos padres** |
| Historial | Lineal | Muestra dónde se juntó el trabajo |

## 4. Conflictos

Un conflicto ocurre cuando **ambas ramas cambiaron las mismas líneas** (o una borró un archivo que la otra modificó). Todo lo demás se une automáticamente.

![login.html con marcadores de conflicto: HEAD tiene "Sign in", feature/login tiene "Log in to your account"; el archivo resuelto conserva "Sign in", y los pasos son editar, borrar los marcadores, git add, git commit](conflict.es.svg)

```widget
{ "type": "flow", "src": "conflict-flow.json" }
```

**Consejos:**
- Usa la herramienta de merge de tu IDE (IntelliJ, VS Code): tres paneles son más fáciles que los marcadores crudos.
- ¿No entiendes el otro cambio? **Pregúntale a su autor**: resolver a ciegas es como entran los bugs.
- Después de resolver, **compila y corre las pruebas** antes de hacer commit.
- `git merge --abort` cancela todo.

## 5. Mantener tu rama al día

```bash
git switch feature/login
git merge main        # trae el último main a tu rama (resuelve los conflictos aquí, no en main)
```

Cuanto más vive una rama, más conflictos acumula. **Mantén las ramas cortas** (días, no meses) y actualízalas seguido. (Rebase es la otra forma de hacerlo: ver *Rebase e historial limpio*.)

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Hacer commit directamente en `main` | Una rama por tarea, unida mediante un pull request |
| Hacer merge en la dirección equivocada | Cámbiate primero a la rama **que recibe** |
| Ramas que viven meses | Ramas pequeñas; une main en ellas seguido |
| Dejar marcadores `<<<<<<<` en el código | Búscalos antes de hacer commit |
| Resolver un conflicto sin entender el otro cambio | Pregúntale al autor; corre las pruebas |
| `git branch -D` sobre trabajo sin unir | Usa `-d`; se niega cuando se perdería trabajo |

## Puntos clave

- Una **rama** es una etiqueta móvil: se crea con `git switch -c`, barata e instantánea.
- **Merge** desde la rama que recibe: `git switch main` y luego `git merge feature`.
- **Fast-forward** mueve la etiqueta; un **merge de tres vías** crea un commit con dos padres.
- **Conflictos** = mismas líneas cambiadas en ambos lados: edita, quita los marcadores, `git add`, `git commit` (o `--abort`).
- Ramas cortas y actualizadas seguido = conflictos pequeños.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
