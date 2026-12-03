# Comentarios de code review

> **En una frase:** un buen comentario de revisión es **específico, amable y explica por qué**, y deja claro **qué tan importante** es: una idea pequeña o algo que se debe corregir antes del merge.

En un code review comentas el trabajo de otra persona, por escrito y muchas veces en tu segundo idioma. Las traducciones directas del español pueden sonar **bruscas** en inglés ("Change this.", "This is wrong."). Unos pocos patrones hacen que tus comentarios sean claros **y** amables, y te ayudan a recibir feedback sin tomarlo como algo personal.

## Anatomía de un buen comentario

![Anatomía de un comentario de revisión: etiqueta, decoración, qué y por qué, más una escala de importancia](review-comment.es.svg)

Muchos equipos usan **Conventional Comments**: cada comentario empieza con una **etiqueta** (*label*) y, si hace falta, una **decoración**.

```plaintext
<label> [decoration]: <qué>
<por qué / razón>
```

| Etiqueta | Para qué se usa | Ejemplo |
| --- | --- | --- |
| **praise** | Algo bien hecho | *praise: These tests are really easy to read.* |
| **nitpick** | Un detalle mínimo, siempre opcional | *nitpick: `d` → `discount`?* |
| **question** | Necesitas entender | *question: Why do we need a List here?* |
| **suggestion** | Una idea de mejora | *suggestion: Could we extract this into a method?* |
| **issue** | Un problema real | *issue (blocking): This allows SQL injection.* |
| **thought** | Una idea para el futuro | *thought: This could become a shared library one day.* |

Las **decoraciones** indican la importancia: **(blocking)** = hay que corregirlo antes del merge; **(non-blocking)** = el autor decide.

## Gramática en 2 minutos

### Suaviza con verbos modales y preguntas

Las órdenes suenan agresivas por escrito. Usa **could / would / might** o convierte la orden en **pregunta**:

| ❌ Demasiado directo | ✅ Amable |
| --- | --- |
| *Change this to a Map.* | ***Could we** use a Map here?* |
| *Add tests.* | ***Would you mind** adding a test for the empty case?* |
| *This is wrong.* | *I think this **might** fail when the list is empty.* |
| *Rename it.* | ***What do you think about** renaming it to `discount`?* |

### Di "we", no "you"

Habla del **código**, no de la persona:

- ❌ *You forgot to close the stream.* → ✅ *It looks like the stream **isn't closed** here.* (voz pasiva)
- ❌ *Your method is too long.* → ✅ *Could **we** split this method?*
- Usa frases con **"I"** para opiniones: *I found this part hard to follow.*

### Segundo condicional → sugerir alternativas

*If + past simple, would + verbo* = una idea hipotética:

- *If we **used** a Set, the lookup **would be** O(1).*
- *If we **moved** this to the domain, it **would be** easier to test.*

### Da siempre una razón

Usa **because, since, so that, otherwise**:

- *Could we use a bind parameter? **Otherwise**, the query is open to SQL injection.*
- *Let's keep it immutable **so that** it's thread-safe.*

## Frases para practicar

```widget
{ "type": "phrases", "src": "phrases.json" }
```

## Un hilo de revisión, comentario por comentario

Estás revisando el PR de Luis. Fíjate cómo cada comentario usa una etiqueta, una razón y un tono amable:

```widget
{ "type": "flow", "src": "dialogue.json" }
```

## Recibir feedback

El code review trata sobre **el código, no sobre ti**. Algunas respuestas útiles:

| Situación | Qué decir |
| --- | --- |
| Estás de acuerdo | *Good catch! / Fair point, I'll update it. / Agreed, done.* |
| Necesitas pensarlo | *Interesting idea. Let me think about it.* |
| No estás de acuerdo | *I see your point, but I chose X because… Would you be OK with that?* |
| No entendiste | *Sorry, could you give me an example?* |
| La discusión se alarga | *Maybe it's easier to discuss this on a quick call?* |

> Cuando un hilo va y viene más de **tres veces**, pásalo a una llamada. Lo escrito tiende a sonar más frío que lo hablado.

## Errores comunes de los hispanohablantes

| ❌ Evita | ✅ Di | Por qué |
| --- | --- | --- |
| *Change this.* | *Could we change this to…?* | El imperativo solo suena brusco por escrito. |
| *This is wrong.* | *I think this might fail when…* | Explica el problema, no juzgues. |
| *Why **you did** this?* | *Why **did you** use a List here?* | Las preguntas llevan *did* + sujeto + verbo. |
| *You **must to** rename it.* | *We **should** rename it.* | No va "to" después de *must*; *should* es más suave. |
| *I suggest **you to use** Optional.* | *I'd suggest **using** Optional.* | *Suggest* + *-ing* (o *suggest that you use*). |
| ***Is better** use a Map.* | ***It's better to** use a Map.* | Sujeto *it* + *to* + verbo. |
| *You **have reason**.* | *You're **right**.* | "Tener razón" = *to be right*. |
| ***Make** sense.* | ***That makes** sense.* | Necesita sujeto y *-s*. |
| ***Is possible** to add a test?* | ***Would it be possible** to add a test?* | Las preguntas invierten: *is it / would it be*. |
| *Remember to **put** tests.* | *Please **add** tests.* | Las pruebas se *add* o *write*. |

## Puntos clave

- Empieza los comentarios con una **etiqueta**: praise, nitpick, question, suggestion, issue.
- Marca la prioridad: **(blocking)** o **(non-blocking)**.
- **Suaviza** con *could / would / might*, preguntas y **"we"**.
- **Explica siempre por qué**, y usa el segundo condicional para proponer alternativas.
- Al recibir feedback: agradece, pregunta, explica. Se trata del código.

## Vocabulario

Las palabras están en inglés para que sigas practicando: intenta recordar su significado antes de voltear la tarjeta.

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
