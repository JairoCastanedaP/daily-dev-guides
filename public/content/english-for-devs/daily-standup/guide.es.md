# La daily (stand-up)

> **En una frase:** una reunión diaria corta (unos 15 minutos) donde cada persona cuenta **qué hizo, qué va a hacer y qué la está bloqueando**, para que el equipo esté alineado.

Se llama *stand-up* porque, originalmente, la gente se ponía de pie para que fuera corta. En Scrum es el **Daily Scrum**, pero la mayoría de equipos simplemente dice **"the daily"** o **"the stand-up"**. Para muchos desarrolladores es la primera vez que hablan inglés en el trabajo todos los días, así que tener unas frases listas hace una gran diferencia.

## La estructura: tres preguntas

![La estructura de la daily: ayer, hoy y bloqueos, cada uno con su gramática](standup.es.svg)

| Parte | Pregunta | Gramática que necesitas | Ejemplo |
| --- | --- | --- | --- |
| **Ayer** | ¿Qué hiciste? | **Past simple** (acciones terminadas) | *Yesterday I **fixed** the login bug.* |
| **Hoy** | ¿Qué vas a hacer? | **Present continuous**, **going to**, **will** | *Today I'm **working** on the payment API.* |
| **Bloqueos** | ¿Algo te detiene? | **Presente simple / continuo** | *I'm **blocked** by the missing API contract.* |

> Tu intervención debe durar **60–90 segundos**. Habla de **resultados** ("I merged the PR"), no de cada actividad ("I opened IntelliJ, then I read the code…").

## Gramática en 2 minutos

### Ayer → past simple

Usa el **past simple** cuando dices *cuándo* pasó (*yesterday, this morning, last week*):

- *Yesterday I **finished** the validation for the orders endpoint.*
- *I **reviewed** two pull requests.*
- *I **had** a meeting with QA.* (irregular: have → **had**)

Con el **present perfect** (*have/has + participio*) **no** dices cuándo. Es común para resultados muy recientes:

- *I'**ve finished** the endpoint, and the PR is ready for review.*
- ❌ *Yesterday I have finished…* → ✅ *Yesterday I finished…*

### Hoy → planes

| Forma | Cuándo | Ejemplo |
| --- | --- | --- |
| **Present continuous** | Algo que ya está en curso o acordado | *Today I'm **working** on error handling.* |
| **Going to** | Un plan que decidiste antes de la reunión | *I'm **going to** deploy to staging this afternoon.* |
| **Will ('ll)** | Una decisión o promesa que haces en ese momento | *Sure, I'**ll** send you the spec after the call.* |

### Bloqueos

- *I'm **blocked by** the missing API contract.*
- *I'm **waiting for** access to the test database.*
- *I **need some help with** the Kafka configuration.*
- ***No blockers** on my side.* / *Nothing blocking me.*

## Frases para practicar

Escucha, repite en voz alta y revisa el significado solo después de intentarlo:

```widget
{ "type": "phrases", "src": "phrases.json" }
```

## Escucha una daily real

Sigue la conversación paso a paso. Cada flecha es el turno pasando de una persona a otra.

```widget
{ "type": "flow", "src": "dialogue.json" }
```

## Errores comunes de los hispanohablantes

| ❌ Evita | ✅ Di | Por qué |
| --- | --- | --- |
| *Yesterday I **have fixed** the bug.* | *Yesterday I **fixed** the bug.* | Con una expresión de tiempo pasado, se usa past simple. |
| *I have a **doubt** about the ticket.* | *I have a **question** about the ticket.* | "Doubt" significa que no crees algo, no "duda" como pregunta. |
| ***Actually** I'm working on payments.* | ***Currently** I'm working on payments.* | *Actually* = "en realidad", no "actualmente". |
| *I **assisted to** the planning.* | *I **attended** the planning.* | *Assist* = ayudar. *Attend* = asistir a una reunión. |
| *I **finished to write** the tests.* | *I **finished writing** the tests.* | Después de *finish* va el verbo con *-ing*. |
| *I **stay blocked**.* / *I'm **blocking**.* | *I'm **blocked**.* | *Blocking* significa que **tú** bloqueas a alguien. |
| *The PR is **pending to review**.* | *The PR is **waiting for review**.* | Es la combinación natural. |
| *I **am agree**.* | *I **agree**.* | *Agree* es un verbo, no lleva "am". |
| ***Explain me** the flow, please.* | *Can you **explain** the flow **to me**?* | *Explain* necesita "to" antes de la persona. |
| *Today I **will to** deploy.* | *Today I'**ll** deploy.* / *I'm **going to** deploy.* | Nunca va "to" después de *will*. |

## Expresiones útiles en reuniones

- **"Let's take this offline."** → Hablemos de esto después, solo con las personas involucradas.
- **"Can we sync up after the stand-up?"** → ¿Podemos hablar después de esta reunión?
- **"Just a quick heads-up…"** → Un aviso o noticia corta.
- **"I'll follow up on that."** → Lo reviso y vuelvo con una respuesta.
- **"Could you repeat that, please?"** / **"Sorry, could you speak a bit slower?"** → ¡Es totalmente normal pedirlo!

## Tu plantilla

Cópiala, llena los espacios con tu trabajo real y léela en voz alta antes de la daily de mañana:

```plaintext
Yesterday I ______________________ (past simple: finished / fixed / reviewed).
Today I'm going to ______________________ (plan).
[No blockers on my side.] / [I'm blocked by ____________ / I'm waiting for ____________.]
```

Ejemplo:

```plaintext
Yesterday I finished the validation for the orders endpoint and opened a PR.
Today I'm going to work on the error handling with ProblemDetail.
No blockers on my side.
```

## Puntos clave

- Tres partes: **ayer, hoy, bloqueos**. Menos de 90 segundos.
- **Past simple** para ayer, **going to / present continuous** para hoy, **will** para promesas rápidas.
- Di **"question"**, no "doubt"; **"currently"**, no "actually"; **"attend"**, no "assist".
- Saca las discusiones largas: **"Let's take this offline."**

## Vocabulario

Las palabras están en inglés para que sigas practicando: intenta recordar su significado antes de voltear la tarjeta.

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
