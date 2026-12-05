# Advanced Git

> **In one sentence:** five tools for real-life situations: **`stash`** puts unfinished work on a shelf, **`cherry-pick`** copies one commit to another branch, **`bisect`** finds the commit that introduced a bug by binary search, **tags** give fixed names to releases, and **hooks** run scripts automatically on commit or push.

## 1. `git stash`: "hold this for a second"

You're halfway through a feature and need to switch branches **now**, but you don't want a "WIP" commit.

![git stash saves uncommitted changes on a stack and cleans the working directory so you can switch branches; git stash pop brings the latest entry back](stash.svg)

```bash
git stash push -u -m "login form half done"   # -u: include untracked files
git stash list                                # stash@{0}: On feature/login: login form half done
git stash show -p stash@{0}                   # see what's inside
git stash pop                                 # apply the latest and remove it from the stack
git stash apply stash@{1}                     # apply, but keep it in the stack
git stash drop stash@{1}                      # delete one entry
git stash branch feature/cache stash@{1}      # turn a stash into a new branch
```

> 💡 Stashes are **local** and easy to forget. For anything longer than a coffee break, a WIP commit on your own branch (amended later) is safer.

## 2. `git cherry-pick`: copy one commit

![On main you run git cherry-pick F to copy only the bug fix F from the feature branch, creating F prime on main while D and E stay on feature](cherry-pick.svg)

```bash
git switch release/1.9          # 1. go to the branch that RECEIVES the commit
git cherry-pick a1b2c3d         # 2. copy it (new commit, new id)
git cherry-pick -x a1b2c3d      # adds "(cherry picked from commit a1b2c3d)" to the message
git cherry-pick A..B            # a range (excluding A)
# conflict? fix → git add → git cherry-pick --continue   (or --abort)
```

**Good uses:** backporting a fix to an older release, rescuing one commit from an abandoned branch.
**Bad use:** moving whole features between branches (that's what merge is for; you'll get duplicated commits).

## 3. `git bisect`: find the commit that broke it

"It worked in v1.4. Now it doesn't. There are 300 commits in between." Don't read them all: **binary search**.

![Between a good commit and a bad one, git bisect checks out the middle commit, you mark it good or bad, and the range halves each round until the first bad commit is found](bisect.svg)

```widget
{ "type": "flow", "src": "bisect-flow.json" }
```

```bash
git bisect start
git bisect bad                 # the current commit is broken
git bisect good v1.4           # this one worked
# Git checks out a commit in the middle → test it →
git bisect good                # or: git bisect bad   (git bisect skip if it can't be tested)
# … repeat … → "a1b2c3d is the first bad commit"
git bisect reset               # back to where you were

# ⚡ automatic: the script returns 0 = good, non-zero = bad
git bisect run ./mvnw -q -Dtest=PdfExportTest test
```

| Commits in the range | Steps needed |
| --- | --- |
| 16 | 4 |
| 300 | ~9 |
| 1,000 | ~10 |

## 4. Tags: names for releases

A **tag** is a label that **never moves** (unlike a branch). Use them to mark versions.

```bash
git tag -a v2.0.0 -m "Version 2.0.0"   # annotated: author, date, message ✅ for releases
git tag v2.0.0-rc1                     # lightweight: just a name
git tag -l "v2.*"                      # list
git show v2.0.0                        # what's in it
git push origin v2.0.0                 # ⚠ tags are NOT pushed by default
git push --follow-tags                 # push commits + their annotated tags
git switch -c fix-1.9 v1.9.0           # start a branch from an old version
git tag -d v2.0.0-rc1 && git push origin --delete v2.0.0-rc1
```

> **Semantic versioning:** `MAJOR.MINOR.PATCH`: `2.0.0` → breaking change, `2.1.0` → new feature, `2.1.1` → bug fix.

## 5. Hooks: automation on your laptop

**Hooks** are scripts in `.git/hooks/` that Git runs at certain moments. If a `pre-*` hook exits with an error, the action is **cancelled**.

| Hook | When | Typical use |
| --- | --- | --- |
| `pre-commit` | before the commit is created | format, lint, block secrets |
| `commit-msg` | after you write the message | check the format (`feat: …`, ticket id) |
| `pre-push` | before pushing | run fast tests |
| `post-merge` / `post-checkout` | after merge / switch | install dependencies |

```bash
# .git/hooks/commit-msg   (chmod +x)
#!/bin/sh
grep -qE '^(feat|fix|docs|refactor|test|chore)(\(.+\))?: .+' "$1" || {
  echo "✖ Use Conventional Commits, e.g. 'feat: add password reset'"; exit 1; }
```

`.git/hooks` is **not versioned**. To share hooks with the team: `git config core.hooksPath .githooks` (folder in the repo), or tools like **Husky** (JS), **pre-commit** (Python) or the **Maven/Gradle** plugins. Hooks can be skipped with `--no-verify`, so the **CI** must still check everything.

## 6. More tools worth knowing

| Command | What for |
| --- | --- |
| `git blame -L 40,60 File.java` | who last changed each line, and in which commit |
| `git log -S "calculateTax" --oneline` | commits that added or removed that text |
| `git log -p --follow File.java` | full history of one file, even across renames |
| `git worktree add ../hotfix main` | a second working directory on another branch, at the same time |
| `git switch -` | back to the previous branch |

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| Stashes forgotten for weeks | `git stash list`; use a WIP commit for long breaks |
| `git stash` without `-u` and new files left behind | `git stash -u` |
| Cherry-picking whole features | Merge the branch |
| Bisecting by hand when a test exists | `git bisect run <test command>` |
| Forgetting to push tags | `git push origin v2.0.0` or `--follow-tags` |
| Trusting hooks as the only check | Hooks can be skipped: CI is the real gate |

## Key takeaways

- **stash**: shelf for unfinished work (`push -u`, `list`, `pop`, `apply`).
- **cherry-pick**: copy single commits (backports); be on the receiving branch.
- **bisect**: binary search for the first bad commit; automate with `bisect run`.
- **tags**: fixed names for versions; annotated for releases; push them explicitly.
- **hooks**: local automation (`pre-commit`, `commit-msg`, `pre-push`); share with `core.hooksPath`, back them with CI.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
