# Explicar un bug

> **En una frase:** una buena explicación de un bug dice **qué pasa, qué debería pasar, cómo reproducirlo, por qué ocurre y cómo se arregló**, con palabras que tu interlocutor entienda.

Los bugs son parte del día de cualquier desarrollador. Los vas a explicar en la daily, en tickets de Jira, en Slack, en llamadas de incidentes y a personas que no son técnicas. Un inglés claro aquí ahorra horas de idas y vueltas.

## La historia de un bug: cinco pasos

![Los cinco pasos para explicar un bug: síntoma, esperado vs. real, pasos para reproducir, causa raíz y solución](bug-story.es.svg)

| Paso | Pregunta | Ejemplo |
| --- | --- | --- |
| **1. Síntoma** | ¿Qué está pasando? | *The payment endpoint **returns** a 500 error.* |
| **2. Esperado vs. real** | ¿Qué debería pasar? | *Expected: the order is created. Actual: nothing is saved.* |
| **3. Pasos para reproducir** | ¿Cómo lo puede ver otra persona? | *Add a product, apply an expired discount code, click "Pay".* |
| **4. Causa raíz** | ¿Por qué pasa? | *The discount **is null** when the code expires, and we **don't handle** it.* |
| **5. Solución y prevención** | ¿Qué hiciste? | *I **added** a null check and a test, and **deployed** a hotfix.* |

## Gramática en 2 minutos

### Presente simple → comportamiento que siempre ocurre

- *The endpoint **returns** a 500 error **when** the cart has an expired code.*
- *The page **doesn't load** on Safari.*

### Past simple y past continuous → lo que pasó

- *The deploy **failed** at 3 p.m.* (un evento terminado)
- ***While** I **was testing** the checkout, the session **expired**.* (acción de fondo + interrupción)

### Condicionales → causa y efecto

- **Zero conditional** (siempre se cumple): *If the user **clicks** twice, the order **is** duplicated.*
- **First conditional** (resultado probable): *If we **add** an index, the query **will be** faster.*

### Voz pasiva → enfócate en lo que pasó, no en quién lo hizo

- *The cache **wasn't invalidated** after the update.*
- *The token **is not refreshed** when it expires.*

> La voz pasiva también mantiene la conversación **sin culpables** (*blameless*): hablas del sistema, no de una persona.

### Hedging → cuando todavía no estás 100% seguro

- ***It looks like** the problem is related to yesterday's release.*
- ***It seems that** the token expires too early.*
- ***I suspect** it's a timezone issue.*
- ***It might be** a race condition.*

## Verbos para describir bugs

| Verbo | Significado | Ejemplo |
| --- | --- | --- |
| **to crash** | dejar de funcionar de golpe | *The app **crashes** on startup.* |
| **to throw** (an exception) | lanzar un error en el código | *It **throws** a NullPointerException.* |
| **to hang / to freeze** | dejar de responder, congelarse | *The UI **freezes** after login.* |
| **to time out** | tardar demasiado y detenerse | *The request **times out** after 30 seconds.* |
| **to break** | dejar de funcionar por un cambio | *The last commit **broke** the build.* |
| **to leak** | perder memoria o datos poco a poco | *The service **leaks** memory.* |
| **to reproduce** | hacer que el bug vuelva a ocurrir | *I can't **reproduce** it locally.* |
| **to roll back** | volver a la versión anterior | *We **rolled back** the release.* |

## Frases para practicar

```widget
{ "type": "phrases", "src": "phrases.json" }
```

## Escucha un incidente real

Llega un problema de clientes, el equipo lo investiga y lo arregla. Síguelo paso a paso:

```widget
{ "type": "flow", "src": "dialogue.json" }
```

## Escribir un reporte de bug

Usa esta plantilla en Jira, GitHub Issues o cualquier gestor (los campos van en inglés, como en la mayoría de equipos):

```plaintext
Title:        Payment fails with an expired discount code
Environment:  Production · v2.14.0 · Chrome 131
Steps to reproduce:
  1. Add any product to the cart.
  2. Apply the discount code SUMMER24 (expired).
  3. Click "Pay".
Expected result: The order is created without the discount.
Actual result:   The API returns 500 and no order is saved.
Logs:         NullPointerException in DiscountService.apply (line 87)
Impact:       All customers with expired codes. About 40 failed payments.
Severity:     High
```

> Un buen título responde **qué** falla y **cuándo**: *"Payment fails with an expired discount code"* es mucho mejor que *"Payment bug"*.

## Explicarlo a personas no técnicas

Gerentes y clientes quieren **impacto, estado y próximos pasos**, no stack traces.

| ❌ Demasiado técnico | ✅ Claro |
| --- | --- |
| *An unhandled null in the discount mapper threw an NPE.* | *Customers with expired discount codes couldn't pay.* |
| *We deployed hotfix 2.14.1 to prod.* | *It's fixed now. Customers can pay again.* |
| *We added a unit test with a null case.* | *We added a check so it doesn't happen again.* |

Ejemplo: *"Between 9 and 11 a.m., customers with expired discount codes couldn't pay. It's fixed now, and we added an automatic test so it doesn't happen again."*

## Errores comunes de los hispanohablantes

| ❌ Evita | ✅ Di | Por qué |
| --- | --- | --- |
| *The system **fell down**.* | *The system **went down**.* / *It **crashed**.* | "Fall down" es para personas y objetos. |
| *I'm going to **revise** the logs.* | *I'm going to **check** the logs.* | *Revise* = modificar o corregir un texto. |
| *It **doesn't works**.* | *It **doesn't work**.* | Después de *doesn't*, el verbo no lleva -s. |
| *I can't **to** reproduce it.* | *I can't reproduce it.* | No va "to" después de *can / can't*. |
| *It's failing **since** two hours.* | *It's been failing **for** two hours.* | *For* + duración, *since* + punto de inicio. |
| *We have to **make a rollback**.* | *We have to **roll back**.* | *Roll back* es el verbo; *rollback* es el sustantivo. |
| *Let's **discuss about** the bug.* | *Let's **discuss** the bug.* | *Discuss* no lleva preposición. |
| *I need more **informations**.* | *I need more **information**.* | *Information* es incontable. |
| *I **realized of** the error.* | *I **realized** the error.* / *I **noticed** it.* | No va "of" después de *realize*. |
| *The error **is presenting** in prod.* | *The error **happens** / **occurs** in prod.* | "Presentarse" ≠ *present*. |

## Puntos clave

- Cinco pasos: **síntoma → esperado vs. real → pasos → causa raíz → solución**.
- **Presente simple** para comportamientos, **past simple** para eventos, **voz pasiva** para causas.
- Usa **hedging** (*it looks like, I suspect*) hasta estar seguro.
- Para personas no técnicas: **impacto, estado y próximos pasos**.

## Vocabulario

Las palabras están en inglés para que sigas practicando: intenta recordar su significado antes de voltear la tarjeta.

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
