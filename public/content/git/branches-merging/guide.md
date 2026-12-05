# Branches & Merging

> **In one sentence:** a **branch** lets you work on something without touching `main`; when it's ready you **merge** it back, either as a **fast-forward** (the label just moves) or with a **merge commit** that joins both histories, and when both sides changed the same lines Git asks **you** to resolve the **conflict**.

## 1. Why branches?

Your feature is half done, and an urgent bug appears in production. Without branches, your unfinished code is mixed with the fix. With branches, each piece of work lives in its own line: `main` stays stable, `feature/login` holds your experiment, `fix/checkout-total` holds the hotfix.

![From commit B, git switch -c feature/login creates a new label; commits D and E move only feature/login, while main later receives commit C](branching.svg)

## 2. Working with branches

```bash
git branch                       # list local branches (* = current)
git branch -a                    # also remote ones
git switch -c feature/login      # create AND switch (old way: git checkout -b)
git switch main                  # go back to main
git branch -d feature/login      # delete (safe: refuses if not merged)
git branch -D feature/login      # force delete (⚠ unmerged commits are lost from view)
git branch -m old-name new-name  # rename
```

> ⚠ Switching branches with uncommitted changes: Git carries them along if there's no conflict, or refuses. Commit (or `git stash`) first.

**Naming:** `feature/123-password-reset`, `fix/456-empty-cart`, `chore/upgrade-spring` (type, ticket, short description).

## 3. Merging

```bash
git switch main               # 1. go to the branch that RECEIVES the work
git merge feature/login       # 2. bring the other branch in
git merge --no-ff feature/login   # always create a merge commit (keeps the feature visible in history)
```

![Fast-forward: main had no new commits, so its label just moves to E. Three-way merge: both branches advanced, so Git creates merge commit M with parents C and E](merge-types.svg)

| | Fast-forward | Three-way merge |
| --- | --- | --- |
| When | `main` has nothing new since the branch was created | Both branches have new commits |
| Result | The `main` label moves forward | A new **merge commit** with **two parents** |
| History | Linear | Shows where work joined |

## 4. Conflicts

A conflict happens when **both branches changed the same lines** (or one deleted a file the other modified). Everything else merges automatically.

![login.html with conflict markers: HEAD has "Sign in", feature/login has "Log in to your account"; the resolved file keeps "Sign in", and the steps are edit, delete the markers, git add, git commit](conflict.svg)

```widget
{ "type": "flow", "src": "conflict-flow.json" }
```

**Tips:**
- Use your IDE's merge tool (IntelliJ, VS Code): three panes are easier than raw markers.
- Unsure about the other change? **Ask its author**: resolving blindly is how bugs get in.
- After resolving, **compile and run the tests** before committing.
- `git merge --abort` cancels everything.

## 5. Keeping your branch up to date

```bash
git switch feature/login
git merge main        # bring the latest main into your branch (resolve conflicts here, not in main)
```

The longer a branch lives, the more conflicts it collects. **Keep branches short** (days, not months) and update them often. (Rebase is the other way to do this: see *Rebase & Clean History*.)

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| Committing directly to `main` | One branch per task, merged through a pull request |
| Merging in the wrong direction | Switch to the **receiving** branch first |
| Branches that live for months | Small branches; merge main into them often |
| Leaving `<<<<<<<` markers in the code | Search for them before committing |
| Resolving a conflict without understanding the other change | Ask the author; run the tests |
| `git branch -D` on unmerged work | Use `-d`; it refuses when work would be lost |

## Key takeaways

- A **branch** is a movable label: create with `git switch -c`, cheap and instant.
- **Merge** from the receiving branch: `git switch main` then `git merge feature`.
- **Fast-forward** moves the label; a **three-way merge** creates a commit with two parents.
- **Conflicts** = same lines changed on both sides: edit, remove markers, `git add`, `git commit` (or `--abort`).
- Short branches, updated often, mean small conflicts.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
