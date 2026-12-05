# Cómo funciona Git

> **En una frase:** Git es un **sistema de control de versiones distribuido**: cada copia de un proyecto es un **repositorio** completo con todo su historial, hecho de **commits** (fotos enlazadas a su padre), y las **ramas** son solo etiquetas móviles que apuntan a commits.

## 1. ¿Por qué control de versiones?

Sin él, las versiones se ven como `project_final_v3_REAL.zip`, nadie sabe quién cambió qué, y dos personas que editan el mismo archivo se sobrescriben. Con Git:

- Cada cambio se guarda como un **commit** con autor, fecha y un **mensaje que explica por qué**.
- Puedes **comparar** dos versiones cualesquiera, **volver** a cualquier punto y trabajar en varias ideas en **paralelo** (ramas).
- Todos tienen el **historial completo** localmente: puedes hacer commits sin conexión, y no hay un único punto de falla.

## 2. Primeros pasos

```bash
git config --global user.name "Ana Ruiz"            # quién eres (una vez por máquina)
git config --global user.email "ana@example.com"
git config --global init.defaultBranch main

git init                  # convierte la carpeta actual en un repositorio (crea .git)
git clone <url>           # o descarga uno existente con todo su historial
```

> Todo el historial vive en la carpeta oculta **`.git`**. Bórrala y la carpeta vuelve a ser solo archivos.

## 3. Las tres áreas

![El directorio de trabajo con index.html y app.js, git add mueve index.html al área de preparación, git commit guarda una foto a1b2 en el repositorio; git restore --staged lo devuelve](three-areas.es.svg)

| Área | Qué es | Comandos |
| --- | --- | --- |
| **Directorio de trabajo** | Los archivos que ves y editas | (tu editor) |
| **Área de preparación** (index) | Lo que irá en el **próximo** commit | `git add`, `git restore --staged` |
| **Repositorio** (`.git`) | El historial guardado de commits | `git commit`, `git log` |

El área de preparación es lo que te permite hacer **commits enfocados**: cambiaste 5 archivos, pero este commit es solo sobre la página de login, así que haces `git add` solo de esos archivos.

## 4. Los commits son fotos

![Tres commits a1b2, c3d4 y e5f6, cada uno con autor, padre, mensaje y un tree con todos los archivos; main y HEAD apuntan a e5f6](history.es.svg)

- Un commit es una **foto completa** del proyecto (los archivos sin cambios se reutilizan, no se copian).
- Cada commit apunta a su **padre**: esa cadena *es* el historial.
- Su id es un **hash SHA** de su contenido y metadatos: `e5f6a7b…`. Cambia cualquier cosa y el id cambia, así que el historial no se puede modificar en silencio.

Mira lo que Git hace por dentro:

```widget
{ "type": "flow", "src": "commit-flow.json" }
```

## 5. Ramas y HEAD

| Nombre | Qué es |
| --- | --- |
| **Rama** (`main`, `feature/login`) | Una etiqueta móvil que apunta a un commit. Avanza cuando haces commit en ella |
| **HEAD** | "Estás aquí": normalmente apunta a la rama actual |
| **Detached HEAD** | HEAD apunta directamente a un commit (p. ej. después de `git switch --detach a1b2`); los commits nuevos ahí no pertenecen a ninguna rama |

Crear una rama no copia ningún archivo: solo escribe una etiqueta nueva. Por eso es instantáneo, incluso en proyectos enormes.

## 6. Git vs. GitHub

| Git | GitHub / GitLab / Bitbucket |
| --- | --- |
| La **herramienta** en tu máquina | Un **servicio** que aloja repositorios en línea |
| Commits, ramas, historial | Pull requests, revisión de código, issues, CI, permisos |
| Funciona sin conexión | Donde el equipo comparte su trabajo (`git push` / `git pull`) |

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Creer que `git commit` sube tu trabajo | Es local; `git push` lo comparte |
| Un commit gigante al final del día | Commits pequeños, cada uno con un propósito |
| Mensajes como "changes", "fix", "asdf" | Explica el *por qué*: "Fix login button color on mobile" |
| Hacer commit de secretos (`.env`, llaves) | Agrégalos al `.gitignore` antes del primer commit |
| Copiar la carpeta del proyecto "por si acaso" | Haz un commit, o crea una rama |
| Borrar `.git` para "empezar de nuevo" | Pierdes todo el historial |

## Puntos clave

- Git = control de versiones **distribuido**: cada clon tiene el historial completo en `.git`.
- **Directorio de trabajo → `git add` → área de preparación → `git commit` → repositorio**.
- Un commit = una **foto** + metadatos + un puntero a su **padre**, identificado por un hash.
- Una **rama** es una etiqueta móvil; **HEAD** dice dónde estás.
- **Git** es la herramienta; **GitHub** es un lugar para compartir y revisar.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
