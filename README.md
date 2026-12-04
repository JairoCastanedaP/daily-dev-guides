# daily-dev-guides

Bite-sized daily study guides on systems engineering, written in English, with examples and a 10-question quiz per topic. Starting with Java architectures: layered, hexagonal, clean and microservices.

## Features

- Guides organized by **sections** and **topics**, one folder per topic.
- Guides written in **Markdown** with Java syntax highlighting.
- **English / Spanish** with a floating one-click language button.
- **English Practice:** speaking trainer with an in-browser AI score (Whisper), listening comprehension, writing exercises and games, fed by every topic that declares practice material. Phrases have natural audio (Piper neural voice, browser speech as fallback).
- **Visual learning:** animated SVG illustrations, step-by-step flow animations and vocabulary flashcards.
- A **10-question quiz** per topic: score, grade and a justification for every answer.
- Best and last score saved in the browser (localStorage).
- Light / dark theme and responsive layout.

## Stack

- Angular 22 (standalone components, signals, new control flow)
- [marked](https://marked.js.org/) + [highlight.js](https://highlightjs.org/) to render the guides

## Run locally

```bash
npm install
npm start
```

Open `http://localhost:4200`.

Production build (output in `dist/daily-dev-guides/browser`):

```bash
npm run build
```

## English Practice (speaking)

`/practice` lets you repeat the phrases of the English module out loud and get a score:

1. **Listen** to the model recording (Piper audio).
2. **Record** yourself with the microphone.
3. **Whisper** (`onnx-community/whisper-base.en`, quantized, ~73 MB) transcribes your voice **inside the browser** with
   [transformers.js](https://github.com/huggingface/transformers.js), running in a web worker. Your audio never leaves the device.
4. The transcript is aligned word by word with the phrase (`src/app/practice/scoring.ts`): words are **underlined** in green (good),
   yellow (not so good) or red (wrong or missing). Contractions and numbers are normalized ("Let's" = "let us", "500" = "five hundred").
5. Compare your recording with the model (shadowing). Best scores are saved in the browser.
6. Choose the **difficulty**: 🟢 Easy (short phrases), 🟡 Medium (a complete idea, 2–4 sentences) or
   🔴 Hard (a text with several paragraphs). Medium and hard texts live in `<topic>/speaking.json`
   (`medium` and `hard` arrays, with `en`, `es`, optional `title`/`titleEs`) and get audio from the same script.

Notes:

- The model is downloaded once from huggingface.co and the ONNX runtime (WASM) from cdn.jsdelivr.net; the browser caches both.
- The microphone only works on **HTTPS** (or `localhost`), so the published site needs a certificate.
- The score measures how clearly the words were understood, not the accent.
- In development builds the engine is exposed as `window.ddgSpeech` for manual testing.

## English Practice (games)

The **Games** tab reuses the phrases and vocabulary of the topics (no extra content needed):

| Game | What you do |
| --- | --- |
| 🧠 Daily Review | Spaced repetition (Leitner boxes): known cards come back later and later, forgotten ones tomorrow. Up to 10 new cards a day. |
| ⚡ Quick Quiz | Choose the meaning of a word against a 15-second timer; streaks give bonus XP. |
| 🎧 Dictation | Listen to the phrase (normal or slow) and type it; scored word by word. |
| 🧩 Sentence Builder | Tap the shuffled words in the right order. |
| ✏️ Fill the Gap | Choose the missing word of a phrase. |
| 🃏 Memory Match | Match each word with its meaning. |

Every activity (including speaking) gives **XP**. The page shows your **level**, **day streak** and **daily goal** (50 XP).
Progress is stored in the browser (`localStorage`, key `ddg.practice.v1`).

## English Practice (listening and writing)

| Tab | Activity | Source |
| --- | --- | --- |
| 🎧 Listening | **Comprehension:** listen to a text (normal or slow) without reading it, answer the questions, then reveal the transcript and its translation. | `listening.json` + the texts of `speaking.json` |
| 🎧 Listening | **Which phrase did you hear?** Pick the phrase among similar ones (8 rounds). | `phrases.json` |
| ✍️ Writing | **Fix the sentence:** rewrite a sentence with a typical Spanish-speaker mistake; the explanation shows why. | `writing.json` → `fix` |
| ✍️ Writing | **Guided writing:** a real work situation, a checklist that ticks itself as you write, and a model answer. Drafts are saved in the browser (`ddg.writing.v1`). | `writing.json` → `guided` |

## English practice in every topic

Any topic (not only the English section) can feed English Practice. Declare the files it has in `catalog.json`:

```json
{ "id": "hexagonal", "status": "ready", "practice": ["phrases", "speaking", "vocabulary", "writing", "listening"] }
```

| File | Used by |
| --- | --- |
| `phrases.json` | Speaking (easy), dictation, builder, gap, "which phrase did you hear?" |
| `speaking.json` | Speaking (medium / hard) and listening comprehension |
| `vocabulary.json` | Daily review, quick quiz, memory match |
| `writing.json` | Fix the sentence and guided writing |
| `listening.json` | Comprehension questions (`textId` points to a text in `speaking.json`) |

`writing.json`:

```json
{
  "fix": [
    { "id": "hx-f1", "wrong": "The domain don't depend on any framework.",
      "correct": ["The domain doesn't depend on any framework."],
      "explanation": "Third person singular: doesn't.", "explanationEs": "Tercera persona: doesn't." }
  ],
  "guided": [
    { "id": "hx-g1", "title": "Propose hexagonal architecture", "situation": "…", "minWords": 50,
      "checklist": [{ "label": "Explain ports", "keywords": ["port", "interface"] }],
      "model": "Paragraph one.\n\nParagraph two." }
  ]
}
```

`listening.json`:

```json
{
  "items": [
    { "id": "hx-l1", "textId": "hexagonal-m1",
      "questions": [{ "q": "What is a port?", "options": ["A network port", "An interface"], "answer": 1, "explain": "optional" }] }
  ]
}
```

The practice page shows the topic filter as one box per section (same look as the sidebar), so new topics appear automatically.

### Subtopics

The **phrase groups** of a topic are its subtopics. Clicking a selected topic opens a small box to tick one or more
subtopics (`?topic=daily-standup&sub=1,2`). Tag the rest of the material with the index of its group (0-based) in the
optional `sub` field, a number or a list:

```json
{ "id": "standup-m3", "en": "Before we finish…", "sub": 4 }
{ "id": "su-g1", "title": "Your stand-up update", "sub": [1, 2, 3] }
```

Speaking texts and writing exercises (`fix` and `guided`) accept `sub`; a listening item uses the `sub` of its text.
Items without `sub` (and the vocabulary) belong to the whole topic and show with any subtopic.

### Audio player

Speaking (model and your recording) and listening comprehension use a playback bar: play/pause, restart, ±5 s, stop,
seek and speed (1×, 0.75×, 1.25×). While the model plays, the word being spoken gets a soft underline. The word
timings are estimated in the browser (`src/app/practice/audio/word-timing.ts`): the MP3 is decoded, its pauses are
detected and anchored to the punctuation of the text, and the words in between are spread by syllables.

## Content structure

All the study content lives in `public/content`, so adding a topic does not require touching Angular code.

```text
public/content
├── catalog.json                     # sections and topics shown in the menu
└── java-architecture                # section id
    └── layered                      # topic id
        ├── guide.md                 # the guide
        └── quiz.json                # 10 questions
```

### Add a new topic

1. Create the folder `public/content/<section>/<topic>/`.
2. Write `guide.md` (start with a `# Title`).
3. Write `quiz.json`:

   ```json
   {
     "title": "Topic title",
     "questions": [
       {
         "id": 1,
         "question": "Question text?",
         "code": "optional code snippet",
         "options": ["A", "B", "C", "D"],
         "answer": 1,
         "explanation": "Why B is the correct answer."
       }
     ]
   }
   ```

   `answer` is the 0-based index of the correct option.

4. Register the topic in `catalog.json` with `"status": "ready"` (use `"soon"` to show it as coming soon)
   and a `"level"`: `basic`, `intermediate` or `advanced`.

The catalog already contains the full roadmap (13 sections, 106 topics) as `"soon"`: to publish a topic,
add its folder and switch its status to `"ready"`. The home page suggests **Today's topic**: the first
ready topic without a quiz score, or the one with the lowest score when everything is done.

### Spanish version

A floating button (bottom right) switches the whole site between English and Spanish with one click. The choice is remembered in the browser.

- **Content files:** create a twin with `.es` before the extension: `guide.es.md`, `quiz.es.json`, `request-flow.es.json`, `vocabulary.es.json`. Widgets referenced in the guide load the `.es` twin automatically. If a twin is missing, the English file is shown with a notice.
- **Quizzes:** keep the same `id`, option order and `answer` index in both languages. Answers are kept when you switch language in the middle of a quiz.
- **Catalog:** add an `es` object to sections and topics: `"es": { "title": "…", "summary": "…" }`.
- **Images:** reference the translated file directly in `guide.es.md` (e.g. `layers.es.svg`).
- **UI texts** (buttons, labels) live in `src/app/core/language.service.ts`.

> When running `npm start`, restart the dev server after **adding new files** to `public/` so they are served.

### Visual and interactive content

Paths are relative to the topic folder.

**Images / illustrations** (SVG, PNG, GIF…). Animated SVGs (CSS animations inside the SVG) work too:

```md
![Alt text](layers.svg)
```

**Step-by-step animation** — a packet travels between boxes while a caption explains each step:

````md
```widget
{ "type": "flow", "src": "request-flow.json" }
```
````

```json
{
  "title": "Diagram title",
  "layout": "vertical",
  "nodes": [{ "id": "a", "label": "Client", "sub": "optional subtitle" }],
  "steps": [{ "from": "a", "to": "b", "label": "method()", "text": "Explanation", "code": "optional" }]
}
```

`layout` can be `vertical` or `horizontal`; a node can also set its own `x`/`y` (canvas 600 px wide).
Optional: `nodeWidth` (box width, default 230) and `bands` to draw colored stripes behind the nodes,
e.g. layers or rings: `"bands": [{ "label": "Use Cases", "from": 220, "to": 330, "tone": "red" }]`
(`tone`: `blue`, `green`, `red` or `yellow`).

**Animated UML class diagram** — classes, interfaces and relations drawn in SVG; each step highlights some of them
and explains them, with optional code. Used by the Design Patterns topics:

````md
```widget
{ "type": "uml", "src": "factory-method-uml.json" }
```
````

```json
{
  "title": "Factory Method",
  "width": 640,
  "build": true,
  "classes": [
    { "id": "channel", "name": "Channel", "kind": "interface", "x": 420, "y": 160, "methods": ["+ send(message)"] },
    { "id": "sms", "name": "SmsChannel", "x": 490, "y": 290, "fields": ["- client: SmsClient"], "methods": ["+ send(message)"] }
  ],
  "relations": [{ "from": "sms", "to": "channel", "type": "implements", "label": "optional" }],
  "steps": [{ "focus": ["sms"], "links": ["sms>channel"], "text": "Explanation", "code": "optional Java" }]
}
```

- `kind`: `class` (default), `interface`, `abstract`, `enum` or `client` (the code that uses the pattern).
- `x`/`y`: top-left corner in a canvas `width` px wide (default 600). The box size is computed from the texts.
- `type`: `extends`, `implements`, `uses`, `creates` (dashed dependency), `association`, `has` (aggregation) or `composes` (composition).
- `build: true` makes each class appear the first time a step focuses it, so the diagram assembles itself.
- A step's `links` use the `from>to` format. Steps without `focus`/`links` show the whole diagram.

**Phrases with audio** — useful sentences with a 🔊 button (browser speech synthesis, normal or slow speed) and a "Meaning" toggle. Ideal for the English module:

````md
```widget
{ "type": "phrases", "src": "phrases.json" }
```
````

```json
{ "title": "Stand-up phrases", "groups": [{ "title": "Yesterday", "phrases": [{ "en": "I fixed the bug.", "es": "Arreglé el bug.", "note": "optional" }] }] }
```

#### Natural audio for the phrases

Each phrase can have a pre-generated MP3 recorded with **[Piper](https://github.com/rhasspy/piper)** (neural text-to-speech that runs locally) and the **LJSpeech** voice (public domain). If a phrase has no `audio` field, the widget falls back to the browser's speech synthesis.

After adding or changing phrases, regenerate the audio (only new phrases are synthesized):

```bash
python3 scripts/generate_audio.py --piper /path/to/piper/piper --model /path/to/en_US-ljspeech-high.onnx
```

Requirements: the Piper binary (`piper_linux_x86_64.tar.gz` from the Piper releases), the voice files `en_US-ljspeech-high.onnx` and `.onnx.json` from [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/ljspeech/high), and GStreamer with `lamemp3enc` (`gst-launch-1.0`). The files go to `<topic>/audio/` and the script writes the `audio` field into `phrases.json` and `phrases.es.json`.

**Flashcards** — flip cards for vocabulary:

````md
```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
````

```json
{ "title": "Vocabulary of the day", "cards": [{ "front": "word", "back": "meaning", "example": "optional" }] }
```

## Project structure

```text
src/app
├── core
│   ├── models.ts             # Catalog, Topic, Quiz types
│   ├── content.service.ts    # loads catalog, guides and quizzes (with .es fallback)
│   ├── language.service.ts   # current language + UI texts
│   ├── markdown.service.ts   # Markdown → HTML with highlighting
│   └── progress.service.ts   # quiz scores in localStorage
└── pages
    ├── home                  # list of sections and topics
    ├── guide                 # renders guide.md
    └── quiz                  # quiz, score and explanations
└── widgets
    ├── flow-diagram          # step-by-step animated diagram
    └── flashcards            # vocabulary flip cards
```
