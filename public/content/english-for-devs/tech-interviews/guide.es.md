# Entrevistas técnicas

> **En una frase:** en una entrevista técnica en inglés, **preséntate con claridad**, cuenta tu experiencia como **historias cortas (STAR)**, **piensa en voz alta** mientras resuelves problemas y **haz buenas preguntas** al final.

Los entrevistadores no esperan un inglés perfecto. Quieren saber si puedes **comunicarte con el equipo**: explicar tus ideas, preguntar cuando algo no está claro y hablar de compromisos (*trade-offs*). Preparar algunas respuestas con anticipación hace una gran diferencia.

> 🎬 **Esta guía tiene tres simulaciones animadas de entrevista.** Usa **👀 Ver** para escuchar una entrevista modelo, y luego **🎯 Tu turno** para elegir las mejores respuestas, recibir retroalimentación y **decirlas en voz alta** con el micrófono.

## Las etapas de una entrevista técnica

![Las cinco etapas de una entrevista técnica: introducción, experiencia, preguntas técnicas, live coding y tus preguntas](interview-stages.es.svg)

| Etapa | Qué te preguntan | Qué evalúan |
| --- | --- | --- |
| **1. Introducción** | *Tell me about yourself.* | Claridad, seguridad |
| **2. Experiencia** | *Tell me about a challenge you faced.* | Impacto real, responsabilidad |
| **3. Preguntas técnicas** | *What's the difference between…?* | Conocimiento, razonamiento |
| **4. Live coding** | *Solve this problem while you explain.* | Resolución de problemas, comunicación |
| **5. Tus preguntas** | *Do you have any questions for us?* | Interés, curiosidad |

### 🎬 Simulación 1: la llamada con la reclutadora

El primer filtro: quién eres, por qué buscas cambio, salario y fecha de inicio.

```widget
{ "type": "interview", "src": "interview-screening.json" }
```

## "Tell me about yourself": presente → pasado → futuro

Prepara esta respuesta (unos **60 segundos**) y practícala en voz alta:

```plaintext
PRESENT  I'm a backend developer with six years of experience, mainly with Java and Spring Boot.
         Currently, I work at a fintech company, where I build payment microservices.
PAST     Before that, I worked on a large monolith, and I led its migration to hexagonal architecture.
FUTURE   Now I'm looking for a role with more ownership of the architecture,
         and that's why this position caught my attention.
```

## Contar historias: el método STAR

Para preguntas como *"Tell me about a time when…"* (cuéntame de una vez en que…), responde en cuatro partes cortas:

![El método STAR: situación, tarea, acción y resultado, con un ejemplo](star.es.svg)

> Usa **"I"**, no solo "we": el entrevistador quiere conocer **tu** aporte. Y termina siempre con un **resultado**, idealmente con un número.

### 🎬 Simulación 2: la entrevista de comportamiento

Conflictos, errores, plazos y debilidades: cada respuesta es una historia STAR.

```widget
{ "type": "interview", "src": "interview-behavioral.json" }
```

## Gramática en 2 minutos

### Present perfect → tu experiencia

- *I**'ve worked** with Spring Boot **for** six years.* (for + duración)
- *I**'ve been working** as a backend developer **since** 2019.* (since + punto de inicio)
- *I**'ve used** Kafka in two projects.* (experiencia, sin un momento específico)

### Past simple → historias concretas

- ***In my last project**, I **designed** the payment API.*
- *We **migrated** to Kubernetes **last year**.*

### Pensar en voz alta → would, primer y segundo condicional

- ***First, I'd** clarify the input. **Then I'd** start with a simple solution.*
- ***If** the list **is** empty, I**'ll** return null.* (un caso real de tu solución)
- ***If** I **had** more time, I **would** add caching.* (una idea que no vas a implementar ahora)

### Comparar opciones → comparativos y trade-offs

- *RabbitMQ is **simpler than** Kafka for task queues, but Kafka is **better for** replaying events.*
- ***The trade-off is** more memory in exchange for faster lookups.*

### 🎬 Simulación 3: la ronda técnica

Tu arquitectura, REST y transacciones, un problema resuelto en voz alta, y un honesto "no lo he usado".

```widget
{ "type": "interview", "src": "interview-technical.json" }
```

## Frases para practicar

```widget
{ "type": "phrases", "src": "phrases.json" }
```

## Las 12 preguntas que casi siempre escucharás

Gira cada tarjeta: qué evalúa **realmente** el entrevistador, y una buena primera frase para empezar tu respuesta.

```widget
{ "type": "flashcards", "src": "questions.json" }
```

## Cuando no sabes (o no entiendes)

Nadie lo sabe todo. El **silencio** es peor que una respuesta honesta y razonada:

| Situación | Qué decir |
| --- | --- |
| No entendiste | *Sorry, could you repeat the question, please?* / *Could you rephrase that?* |
| Necesitas tiempo | *That's a good question. Let me think for a moment.* |
| No lo sabes con exactitud | *I'm not 100% sure, but my guess would be… because…* |
| No lo has usado | *I haven't used GraphQL directly, but I've worked with REST, and I'd expect…* |
| Quieres confirmar | *Just to make sure I understand: you mean…, right?* |

## Preguntas para el entrevistador

Prepara siempre **dos o tres**. Muestran interés y te ayudan a decidir:

- *What does a typical day look like for the team?*
- *How do you do code reviews and deployments?*
- *What are the biggest technical challenges for the next year?*
- *How do you measure success in this role during the first three months?*
- *What do you enjoy most about working here?*

> Evita empezar por el salario o las vacaciones en una ronda técnica; normalmente hay una conversación aparte para eso.

## Entrevistas remotas: checklist

| Antes | Durante |
| --- | --- |
| Prueba cámara, micrófono y el enlace de la reunión 10 minutos antes | Mira a la cámara cuando hablas, no tu propia cara |
| Habitación tranquila, fondo neutro, portátil cargado | Las pausas cortas están bien: *"Let me think for a moment."* |
| Cierra notificaciones y otras apps; comparte solo una ventana | Si algo falla, dilo: *"Sorry, you froze for a second."* |
| Ten tu CV, la oferta y tus preguntas en papel | Toma notas cortas, y sonríe: tu voz suena más amable |

> El widget de **Frases para practicar** incluye grupos de **videollamadas** y **salario y ofertas**.

## Errores comunes de los hispanohablantes

| ❌ Evita | ✅ Di | Por qué |
| --- | --- | --- |
| *I **have 5 years working** with Java.* | *I**'ve been working** with Java **for** 5 years.* / *I have 5 years **of experience** with Java.* | Son las estructuras naturales para hablar de experiencia. |
| *I **work** here **since** 2019.* | *I**'ve worked** here since 2019.* | *Since* necesita el present perfect. |
| *I'm **developer**.* | *I'm **a** developer.* | Las profesiones llevan *a / an*. |
| *I'm **interesting** in this position.* | *I'm **interested** in this position.* | *Interested* = lo que sientes. |
| ***Actually** I work at a bank.* | ***Currently** I work at a bank.* | *Actually* = "en realidad". |
| *I have experience **in develop** APIs.* | *I have experience **developing** APIs.* | Después de una preposición va *-ing*. |
| *I **didn't understood**.* | *I **didn't understand**.* | Después de *didn't*, el verbo base. |
| ***My last job** I designed…* | ***In** my last job, I designed…* | Necesita preposición. |
| *Can you **repeat**?* | ***Could** you repeat **that**, please?* | Más suave y completo. |
| *I'm **expert in** Kafka.* | *I **have strong experience with** Kafka.* | Necesita *an*, y así suena más modesto. |

## Puntos clave

- *Tell me about yourself* = **presente → pasado → futuro**, en unos 60 segundos.
- Responde las preguntas de experiencia con **STAR** y usa **"I"**.
- **Present perfect** para la experiencia, **past simple** para historias concretas.
- En el live coding, **piensa en voz alta**: aclara, solución simple, mejora.
- Si no sabes, **razona en voz alta** en vez de quedarte en silencio. Haz **2–3 preguntas** al final.

## Vocabulario

Las palabras están en inglés para que sigas practicando: intenta recordar su significado antes de voltear la tarjeta.

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
