# daily-dev-guides

Bite-sized daily study guides on systems engineering, written in English, with examples and a 10-question quiz per topic. Starting with Java architectures: layered, hexagonal, clean and microservices.

## Features

- Guides organized by **sections** and **topics**, one folder per topic.
- Guides written in **Markdown** with Java syntax highlighting.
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

4. Register the topic in `catalog.json` with `"status": "ready"` (use `"soon"` to show it as coming soon).

## Project structure

```text
src/app
├── core
│   ├── models.ts             # Catalog, Topic, Quiz types
│   ├── content.service.ts    # loads catalog, guides and quizzes
│   ├── markdown.service.ts   # Markdown → HTML with highlighting
│   └── progress.service.ts   # quiz scores in localStorage
└── pages
    ├── home                  # list of sections and topics
    ├── guide                 # renders guide.md
    └── quiz                  # quiz, score and explanations
```
