# Undoing Things

> **In one sentence:** almost everything in Git can be undone: **`restore`** throws away or unstages file changes, **`commit --amend`** fixes the last commit, **`reset`** moves your branch back (only for **local** commits), **`revert`** adds a new commit that cancels a **shared** one, and **`reflog`** finds commits you thought you had lost.

## 1. Pick the right tool

![A map from six situations to the right command: restore, restore --staged, commit --amend, reset, revert and reflog](undo-map.svg)

> 🔑 **The one question that matters:** *has anyone else got this commit?*
> - **No** (only on your laptop) → you can rewrite it: `amend`, `reset`, `rebase`.
> - **Yes** (pushed to `main` or a shared branch) → **don't rewrite**: `revert`.

## 2. Undo changes in files

```bash
git restore src/App.java            # ⚠ discard my edits (back to the last commit)
git restore .                       # ⚠ discard ALL edits in the working directory
git restore --staged src/App.java   # unstage, but keep the edit
git restore --source=HEAD~2 pom.xml # bring the version from 2 commits ago
git clean -n                        # list untracked files that would be deleted
git clean -fd                       # ⚠ delete untracked files and folders
```

> `git status` tells you these commands: read it! (Old forms: `git checkout -- file`, `git reset HEAD file`.)

## 3. Fix the last commit

```bash
git commit --amend -m "Add password reset endpoint"   # new message
git add Forgotten.java
git commit --amend --no-edit                          # add the forgotten file
```

`--amend` **replaces** the last commit with a new one. Fine before pushing; on a pushed branch only if it's **yours alone** (then `--force-with-lease`).

## 4. `git reset`: move the branch back

![git reset HEAD~1 moves main from C back to B; --soft keeps the changes staged, --mixed keeps them in the working directory, --hard erases them](reset-modes.svg)

```bash
git reset --soft HEAD~1    # undo the commit, keep the changes STAGED (redo the commit)
git reset HEAD~1           # --mixed (default): keep the changes, unstaged
git reset --hard HEAD~1    # ⚠ undo the commit AND erase the changes
git reset --hard origin/main   # ⚠ make my branch identical to the remote
```

| Mode | Branch moves back | Staging | Your files |
| --- | --- | --- | --- |
| `--soft` | ✅ | kept | kept |
| `--mixed` (default) | ✅ | cleared | kept |
| `--hard` | ✅ | cleared | **⚠ erased** |

> ⚠ **`--hard` + uncommitted changes = gone forever.** Run `git status` (or `git stash`) first.

## 5. `git revert`: undo a shared commit safely

![reset --hard B removes commit C from the branch by rewriting history; revert C adds a new commit that applies the opposite changes and keeps history intact](revert-vs-reset.svg)

```bash
git revert a1b2c3d           # new commit "Revert 'Add discount rule'"
git revert -m 1 <merge-id>   # undo a merge commit (keep the main side)
git revert --no-commit A..B  # undo a range, then commit once
```

**Bad commit on `main` in production?** `git revert`, pull request, deploy. Nobody's history breaks.

## 6. `git reflog`: the safety net

Git **doesn't delete commits immediately**. After a `reset`, a `rebase` or `git branch -D`, the commits are only *unreachable*, and the **reflog** remembers them (≈ 90 days, local only).

```widget
{ "type": "flow", "src": "reflog-flow.json" }
```

```bash
git reflog
# e4f5a6b HEAD@{0}: reset: moving to HEAD~3
# 9c8d7e6 HEAD@{1}: commit: Add email notification   ← before the accident
git branch rescue 9c8d7e6      # safest: keep it in a new branch
git reset --hard 9c8d7e6       # or move the current branch back there
```

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| `reset --hard` with uncommitted work | `git status` first; `git stash` if unsure |
| `reset` + force push on `main` | `git revert` + normal push |
| Amending a commit others already pulled | A new commit, or revert |
| `git clean -fd` without looking | `git clean -n` first (dry run) |
| Deleting the repo and cloning again | `git reflog`: the commits are still there |
| Thinking reflog saves uncommitted edits | It only remembers **commits**: commit often |

## Key takeaways

- Files: **`restore`** (discard) and **`restore --staged`** (unstage).
- Last commit: **`commit --amend`**.
- Local commits: **`reset`** `--soft` / `--mixed` / `--hard` (⚠ erases files).
- Shared commits: **`revert`**: adds an "opposite" commit, rewrites nothing.
- Lost commits: **`reflog`** + `git branch rescue <id>`.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
