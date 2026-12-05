# Estrategias de ramas

> **En una frase:** una **estrategia de ramas** es el acuerdo del equipo sobre **qué ramas existen, dónde empieza el trabajo nuevo y cómo llega a producción**: **GitFlow** usa `main` + `develop` de larga vida con ramas feature, release y hotfix (bueno para **releases versionados**), mientras que **GitHub Flow** y **trunk-based development** mantienen **un `main` desplegable** y **ramas muy cortas** (bueno para **despliegue continuo**).

## 1. Por qué el equipo necesita una

Sin reglas, cada uno crea ramas desde un sitio distinto, las ramas viven meses, nadie sabe qué hay en producción y cada merge es una pelea. Una estrategia responde cuatro preguntas:

1. ¿Qué ramas **viven para siempre**?
2. ¿Dónde empieza una **funcionalidad nueva** y dónde termina?
3. ¿Cómo **publicamos** una versión?
4. ¿Cómo **arreglamos producción** con urgencia?

## 2. GitFlow

![main guarda los releases con tags de versión, develop integra las funcionalidades, las ramas feature parten de develop, las ramas release estabilizan una versión y se unen a main y develop, las ramas hotfix parten de main y se unen a ambas](gitflow.es.svg)

| Rama | Parte de | Se une a | Vive |
| --- | --- | --- | --- |
| `main` | — | — | siempre: **solo versiones publicadas** (con tag) |
| `develop` | `main` | — | siempre: la próxima versión en construcción |
| `feature/*` | `develop` | `develop` | días / semanas |
| `release/*` | `develop` | `main` **y** `develop` | hasta que sale la versión |
| `hotfix/*` | `main` | `main` **y** `develop` | horas |

```bash
git switch -c feature/login develop          # funcionalidad nueva
git switch -c release/2.0 develop            # congelar la versión 2.0: desde ahora solo arreglos
git switch main && git merge --no-ff release/2.0 && git tag -a v2.0 -m "Version 2.0"
git switch develop && git merge --no-ff release/2.0
```

### Hotfix, paso a paso

```widget
{ "type": "flow", "src": "hotfix-flow.json" }
```

✅ Versiones claras, soporte en paralelo de releases, un `main` estable.
❌ Muchas ramas y merges; feedback lento; ramas de larga vida = conflictos grandes.

## 3. GitHub Flow y trunk-based development

![Una sola rama main con muchas ramas de vida corta que vuelven rápido mediante un pull request pequeño; las funcionalidades sin terminar se esconden tras feature flags](trunk-based.es.svg)

**GitHub Flow** (6 reglas en la práctica):
1. `main` **siempre se puede desplegar**.
2. Crea una rama con nombre descriptivo desde `main`.
3. Haz commit y push seguido.
4. Abre un **pull request** pronto; pide revisión.
5. Une tras la revisión y con el **CI en verde**.
6. **Despliega** justo después del merge.

**Trunk-based development** va más allá: las ramas viven **horas, como mucho uno o dos días** (o se hace commit directo al *trunk* con pair programming). El trabajo sin terminar se une **detrás de un feature flag**:

```java
if (featureFlags.isEnabled("pdf-export", user)) {
    return pdfExporter.export(order);   // código nuevo: desplegado, pero APAGADO para la mayoría
}
return legacyExporter.export(order);
```

✅ Conflictos mínimos, feedback rápido, despliegue continuo.
❌ Necesita **buenas pruebas automáticas** y CI; hay que limpiar los feature flags después.

## 4. ¿Cuál elegir?

| | GitFlow | GitHub Flow | Trunk-based |
| --- | --- | --- | --- |
| Ramas de larga vida | `main` + `develop` | `main` | `main` (trunk) |
| Vida de una rama | días–semanas | días | horas–2 días |
| Releases | versionados, programados | cada merge | cada merge (o varios al día) |
| Ideal para | apps móviles/escritorio, librerías, varias versiones soportadas | apps web y APIs | equipos de alto rendimiento con CI fuerte |
| Trabajo sin terminar | se queda en su rama | rama corta | feature flag |

> 💡 Elijas lo que elijas: **integra seguido**. Cuanto más vive una rama, peor es su merge.

## 5. Protege las ramas importantes

En GitHub/GitLab, activa la **protección de rama** en `main` (y `develop`):
- Exigir un **pull request** con al menos una **aprobación**.
- Exigir que pasen los **status checks** (CI).
- **Bloquear force push** y el borrado.
- Opcional: historial lineal, commits firmados, revisión de CODEOWNERS.

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Elegir GitFlow para un servicio que despliega a diario | GitHub Flow / trunk-based |
| Ramas feature que viven un mes | Divide en PRs pequeños; feature flags |
| Hotfix creado desde `develop` | Créalo desde `main` (lo que está en producción) |
| Olvidar unir el hotfix a `develop` | Únelo a ambas, o el bug vuelve |
| Feature flags que nunca se quitan | Quita el flag cuando la funcionalidad esté activa del todo |
| `main` sin protección | PR + CI obligatorios; force push bloqueado |

## Puntos clave

- Una estrategia = qué ramas viven siempre, dónde empieza el trabajo, cómo se publica y se hace hotfix.
- **GitFlow**: `main` (releases) + `develop`; ramas feature / release / hotfix. Productos versionados.
- **GitHub Flow**: un `main` siempre desplegable, ramas cortas, PR + CI, deploy tras el merge.
- **Trunk-based**: ramas aún más cortas; el trabajo sin terminar tras **feature flags**.
- **Protege** `main`; **integra seguido** elijas lo que elijas.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
