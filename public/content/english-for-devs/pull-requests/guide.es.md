# Escribir pull requests

> **En una frase:** un buen pull request tiene un **título claro**, una descripción que dice **qué cambió, por qué y cómo probarlo**, commits pequeños y enfocados, y respuestas amables a la revisión.

Un pull request (PR), llamado *merge request* en GitLab, es donde tu código se encuentra con tu equipo. Los revisores leen tu inglés antes que tu Java, así que un PR claro se aprueba más rápido y con menos preguntas.

## Anatomía de un pull request

La interfaz de GitHub está en inglés, así que la maqueta también:

![Anatomía de un pull request: título, descripción, revisores, validaciones de CI y botón de merge](pr-anatomy.svg)

| Parte | Qué contiene | Ejemplo |
| --- | --- | --- |
| **1. Título** | Una línea, en modo imperativo | *Add validation for expired discount codes* |
| **2. Descripción** | Qué, por qué y cómo probar | *This PR adds… because… To test it…* |
| **3. Revisores** | Quién debe aprobar | *@laura* |
| **4. Validaciones de CI** | Build, pruebas, quality gate | *✓ Build ✓ Tests ✓ Sonar* |
| **5. Merge** | Después de la aprobación y con todo en verde | *Squash and merge* |

## Gramática en 2 minutos

### Títulos y commits → modo imperativo

Escribe títulos y mensajes de commit como **órdenes**, igual que los mensajes por defecto de Git (*Merge branch…*, *Revert…*). Compruébalo con esta frase:

> *"If applied, this commit will **___**."* (Si se aplica, este commit va a ___.)

| ✅ Imperativo | ❌ Evita |
| --- | --- |
| *Add validation for expired codes* | *Added validation…* / *Adding validation…* |
| *Fix 500 error on payment* | *Fixed the bug* / *Fixes* |
| *Remove unused DTOs* | *Removing some stuff* |

### Descripción → presente simple + past simple

- Lo que hace el PR (**presente simple**): *This PR **adds** a null check and **returns** 400 instead of 500.*
- Lo que hiciste (**past simple**): *I **moved** the validation to the domain and **added** three tests.*
- Por qué (**because / so that / to**): *We need it **so that** customers with expired codes can still pay.*

### Enlazar tickets

- ***Closes** #123* / ***Fixes** JIRA-123* → el ticket se cierra automáticamente al hacer merge (en GitHub).
- ***Related to** #120* → está relacionado, pero no lo cierra.
- ***Depends on** #118* → primero hay que hacer merge del #118. (Nunca *depends of*.)

## Mensajes de commit: Conventional Commits

Muchos equipos usan el formato **Conventional Commits**: `type(scope): description`.

| Tipo | Cuándo | Ejemplo |
| --- | --- | --- |
| `feat` | Una funcionalidad nueva | `feat(orders): add discount code validation` |
| `fix` | La corrección de un bug | `fix(payment): handle expired discount codes` |
| `refactor` | Cambio de código sin comportamiento nuevo | `refactor: extract DiscountPolicy class` |
| `test` | Agregar o corregir pruebas | `test: cover null discount case` |
| `docs` | Documentación | `docs: explain error codes in README` |
| `chore` | Build, dependencias, herramientas | `chore: upgrade Spring Boot to 3.5` |

> Mantén la primera línea **por debajo de ~50 caracteres**, en minúscula después del tipo y sin punto final. Si necesitas más detalle, deja una línea en blanco y escribe un cuerpo.

## Frases para practicar

```widget
{ "type": "phrases", "src": "phrases.json" }
```

## La vida de un pull request

De "abierto" a "merged", comentario por comentario:

```widget
{ "type": "flow", "src": "dialogue.json" }
```

## Plantilla para la descripción de un PR

La descripción va en inglés, como en la mayoría de equipos:

```markdown
## What
Add validation for expired discount codes in the payment flow.

## Why
Customers with an expired code got a 500 error and couldn't pay (JIRA-123).

## How
- Move the expiration rule to `Discount.isValid()`.
- Return 400 with a ProblemDetail instead of throwing an NPE.

## How to test
1. Start the app with the `local` profile.
2. POST /api/orders with the code `SUMMER24` (expired).
3. Expect 201 Created and no discount applied.

## Checklist
- [x] Unit tests added
- [x] No breaking changes in the API
- [ ] Docs updated (not needed)

Closes JIRA-123
```

## Responder a los comentarios de la revisión

| Situación | Qué escribir |
| --- | --- |
| El revisor tiene razón | *Good catch! Fixed in `a1b2c3d`.* / *Done ✅* |
| Necesitas entender mejor | *Could you clarify what you mean by…?* |
| No estás de acuerdo (con cortesía) | *I see your point, but I'd prefer to keep it because… What do you think?* |
| Está fuera del alcance | *Good idea. I'll handle it in a follow-up PR.* |
| Terminaste todos los cambios | *I've addressed all the comments. Could you take another look?* |

### Siglas del code review

| Sigla | Significado |
| --- | --- |
| **LGTM** | Looks good to me: me parece bien (aprobación) |
| **PTAL** | Please take a look: por favor revísalo |
| **nit** | Sugerencia pequeña que no bloquea (*nit: rename this variable*) |
| **WIP** | Work in progress: trabajo en curso, aún no está listo |
| **TL;DR** | Too long; didn't read: resumen corto |
| **IMO / IMHO** | In my (humble) opinion: en mi (humilde) opinión |
| **AFAIK** | As far as I know: hasta donde sé |

## Errores comunes de los hispanohablantes

| ❌ Evita | ✅ Di | Por qué |
| --- | --- | --- |
| Título: *Added validation* | Título: *Add validation* | Títulos y commits van en imperativo. |
| Título: *Fix bug* | *Fix 500 error with expired discount codes* | Sé específico: qué y cuándo. |
| *I corrected the **observations**.* | *I've **addressed the review comments**.* | Las "observaciones" de una revisión son *comments / feedback*. |
| *I did **a refactor of** the service.* | *I **refactored** the service.* | Usa el verbo directamente. |
| *Can you **make the merge**?* | *Can you **merge** it?* | *Merge* ya es el verbo. |
| ***Is** ready for review.* | ***It's** ready for review.* | El inglés necesita sujeto. |
| *This PR **depends of** #45.* | *This PR **depends on** #45.* | *Depend on*, nunca *of*. |
| ***Waiting your** review.* | ***Waiting for** your review.* | Se dice *wait for* algo. |
| *Please, **approve it now**.* | *Could you take another look **when you have a moment**?* | Más suave y cortés. |
| *I agree, **I change it**.* | *Good point, **I'll change** it.* / *Done!* | Usa *will* para una decisión tomada en el momento. |

## Puntos clave

- Títulos y commits en **imperativo**: *Add, Fix, Remove, Refactor*.
- Descripción: **What, Why, How, How to test**, y enlaza el ticket (*Closes #123*).
- Usa **Conventional Commits** (`feat:`, `fix:`, `refactor:`…).
- Responde a las revisiones con **"Good catch!"**, **"Done"** o un amable **"I see your point, but…"**.

## Vocabulario

Las palabras están en inglés para que sigas practicando: intenta recordar su significado antes de voltear la tarjeta.

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
