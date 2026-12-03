# Code Review Comments

> **In one sentence:** a good review comment is **specific, kind and explains why**, and it makes clear **how important** it is: a small idea or something that must be fixed before merging.

In a code review you comment on someone's work, in writing, often in a second language. Direct translations from Spanish can sound **rude** in English ("Change this.", "This is wrong."). A few patterns make your comments clear **and** friendly, and help you receive feedback without taking it personally.

## Anatomy of a good comment

![Anatomy of a review comment: label, decoration, what and why, plus a scale from praise to blocking issue](review-comment.svg)

Many teams use **Conventional Comments**: start each comment with a **label** and, if needed, a **decoration**.

```plaintext
<label> [decoration]: <what>
<why / reason>
```

| Label | Use it for | Example |
| --- | --- | --- |
| **praise** | Something done well | *praise: These tests are really easy to read.* |
| **nitpick** | A tiny detail, always optional | *nitpick: `d` → `discount`?* |
| **question** | You need to understand | *question: Why do we need a List here?* |
| **suggestion** | An improvement idea | *suggestion: Could we extract this into a method?* |
| **issue** | A real problem | *issue (blocking): This allows SQL injection.* |
| **thought** | An idea for the future | *thought: This could become a shared library one day.* |

**Decorations** say how important it is: **(blocking)** = must be fixed before merging, **(non-blocking)** = the author decides.

## Grammar in 2 minutes

### Soften with modal verbs and questions

Orders sound aggressive in writing. Use **could / would / might** or turn the order into a **question**:

| ❌ Too direct | ✅ Friendly |
| --- | --- |
| *Change this to a Map.* | ***Could we** use a Map here?* |
| *Add tests.* | ***Would you mind** adding a test for the empty case?* |
| *This is wrong.* | *I think this **might** fail when the list is empty.* |
| *Rename it.* | ***What do you think about** renaming it to `discount`?* |

### Say "we", not "you"

Talk about **the code**, not the person:

- ❌ *You forgot to close the stream.* → ✅ *It looks like the stream **isn't closed** here.* (passive)
- ❌ *Your method is too long.* → ✅ *Could **we** split this method?*
- Use **"I" statements** for opinions: *I found this part hard to follow.*

### Second conditional → suggest alternatives

*If + past simple, would + verb* = a hypothetical idea:

- *If we **used** a Set, the lookup **would be** O(1).*
- *If we **moved** this to the domain, it **would be** easier to test.*

### Always give a reason

Use **because, since, so that, otherwise**:

- *Could we use a bind parameter? **Otherwise**, the query is open to SQL injection.*
- *Let's keep it immutable **so that** it's thread-safe.*

## Phrases to practice

```widget
{ "type": "phrases", "src": "phrases.json" }
```

## A review thread, comment by comment

You are reviewing Luis's PR. Watch how each comment uses a label, a reason and a friendly tone:

```widget
{ "type": "flow", "src": "dialogue.json" }
```

## Receiving feedback

Code review is about **the code, not about you**. Some useful answers:

| Situation | What to say |
| --- | --- |
| You agree | *Good catch! / Fair point, I'll update it. / Agreed, done.* |
| You need time to think | *Interesting idea. Let me think about it.* |
| You disagree | *I see your point, but I chose X because… Would you be OK with that?* |
| You didn't understand | *Sorry, could you give me an example?* |
| The discussion gets long | *Maybe it's easier to discuss this on a quick call?* |

> When a thread goes back and forth more than **three times**, move to a call. Writing tends to sound colder than speaking.

## Common mistakes of Spanish speakers

| ❌ Avoid | ✅ Say | Why |
| --- | --- | --- |
| *Change this.* | *Could we change this to…?* | The bare imperative sounds rude in writing. |
| *This is wrong.* | *I think this might fail when…* | Explain the problem, don't judge. |
| *Why **you did** this?* | *Why **did you** use a List here?* | Questions need *did* + subject + verb. |
| *You **must to** rename it.* | *We **should** rename it.* | No "to" after *must*; *should* is softer. |
| *I suggest **you to use** Optional.* | *I'd suggest **using** Optional.* | *Suggest* + *-ing* (or *suggest that you use*). |
| ***Is better** use a Map.* | ***It's better to** use a Map.* | Subject *it* + *to* + verb. |
| *You **have reason**.* | *You're **right**.* | "Tener razón" = *to be right*. |
| ***Make** sense.* | ***That makes** sense.* | It needs a subject and *-s*. |
| ***Is possible** to add a test?* | ***Would it be possible** to add a test?* | Questions invert: *is it / would it be*. |
| *Remember to **put** tests.* | *Please **add** tests.* | You *add* or *write* tests. |

## Key takeaways

- Start comments with a **label**: praise, nitpick, question, suggestion, issue.
- Mark priority: **(blocking)** or **(non-blocking)**.
- **Soften** with *could / would / might*, questions and **"we"**.
- **Always explain why**, and use the second conditional for alternatives.
- When you receive feedback: thank, ask, explain. It's about the code.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
