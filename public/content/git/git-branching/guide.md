# Branching Strategies

> **In one sentence:** a **branching strategy** is the team's agreement on **which branches exist, where new work starts and how it reaches production**: **GitFlow** uses long-lived `main` + `develop` with feature, release and hotfix branches (good for **versioned releases**), while **GitHub Flow** and **trunk-based development** keep **one deployable `main`** and **very short branches** (good for **continuous deployment**).

## 1. Why the team needs one

Without rules, everybody branches from somewhere different, branches live for months, nobody knows what's in production, and every merge is a fight. A strategy answers four questions:

1. Which branches **live forever**?
2. Where does a **new feature** start, and where does it end?
3. How do we **release** a version?
4. How do we **fix production** urgently?

## 2. GitFlow

![main holds releases with version tags, develop integrates features, feature branches start from develop, release branches stabilise a version and merge into main and develop, hotfix branches start from main and merge into both](gitflow.svg)

| Branch | Starts from | Merges into | Lives |
| --- | --- | --- | --- |
| `main` | — | — | forever: **only released versions** (tagged) |
| `develop` | `main` | — | forever: the next version being built |
| `feature/*` | `develop` | `develop` | days / weeks |
| `release/*` | `develop` | `main` **and** `develop` | until the version ships |
| `hotfix/*` | `main` | `main` **and** `develop` | hours |

```bash
git switch -c feature/login develop          # new feature
git switch -c release/2.0 develop            # freeze version 2.0: only fixes from now on
git switch main && git merge --no-ff release/2.0 && git tag -a v2.0 -m "Version 2.0"
git switch develop && git merge --no-ff release/2.0
```

### Hotfix, step by step

```widget
{ "type": "flow", "src": "hotfix-flow.json" }
```

✅ Clear versions, parallel support of releases, a stable `main`.
❌ Many branches and merges; slow feedback; long-lived branches = big conflicts.

## 3. GitHub Flow and trunk-based development

![A single main branch with many short-lived branches that each merge back quickly through a small pull request; unfinished features are hidden behind feature flags](trunk-based.svg)

**GitHub Flow** (6 rules in practice):
1. `main` is **always deployable**.
2. Create a descriptive branch from `main`.
3. Commit and push often.
4. Open a **pull request** early; ask for review.
5. Merge after review and **green CI**.
6. **Deploy** right after merging.

**Trunk-based development** goes further: branches live **hours, at most a day or two** (or people commit straight to *trunk* with pair programming). Unfinished work is merged **behind a feature flag**:

```java
if (featureFlags.isEnabled("pdf-export", user)) {
    return pdfExporter.export(order);   // new code: deployed, but OFF for most users
}
return legacyExporter.export(order);
```

✅ Tiny conflicts, fast feedback, continuous deployment.
❌ Needs **good automated tests** and CI; feature flags must be cleaned up later.

## 4. Which one?

| | GitFlow | GitHub Flow | Trunk-based |
| --- | --- | --- | --- |
| Long-lived branches | `main` + `develop` | `main` | `main` (trunk) |
| Branch life | days–weeks | days | hours–2 days |
| Releases | versioned, scheduled | every merge | every merge (or several a day) |
| Best for | mobile/desktop apps, libraries, several supported versions | web apps and APIs | high-performing teams with strong CI |
| Unfinished work | stays in its branch | short branch | feature flag |

> 💡 Whatever you choose: **integrate often**. The longer a branch lives, the worse its merge.

## 5. Protect the important branches

On GitHub/GitLab, set **branch protection** on `main` (and `develop`):
- Require a **pull request** with at least one **approval**.
- Require **status checks** (CI) to pass.
- **Block force pushes** and deletion.
- Optional: require linear history, signed commits, CODEOWNERS review.

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| Choosing GitFlow for a service that deploys daily | GitHub Flow / trunk-based |
| Feature branches that live for a month | Split into small PRs; feature flags |
| Hotfix branched from `develop` | Branch from `main` (what's in production) |
| Forgetting to merge the hotfix into `develop` | Merge into both, or the bug comes back |
| Feature flags that are never removed | Remove the flag once the feature is fully on |
| No branch protection on `main` | PR + CI required; force push blocked |

## Key takeaways

- A strategy = which branches live forever, where work starts, how it's released and hotfixed.
- **GitFlow**: `main` (releases) + `develop`; feature / release / hotfix branches. Versioned products.
- **GitHub Flow**: one always-deployable `main`, short branches, PR + CI, deploy after merge.
- **Trunk-based**: even shorter branches; unfinished work behind **feature flags**.
- **Protect** `main`; **integrate often** whatever you choose.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
