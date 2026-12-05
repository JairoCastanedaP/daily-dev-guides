# Registries & Security

> **In one sentence:** images live in a **registry** (Docker Hub, ECR, GHCR…), reached by a pipeline that **tests, scans and tags** them before pushing; a secure container runs as a **non-root user** on a **minimal base**, with **no secrets baked in**, a **read-only** filesystem and **no extra capabilities**.

## 1. Registries

```bash
docker login ghcr.io -u my-user --password-stdin < token.txt
docker tag shop:dev ghcr.io/acme/shop:1.4.0
docker push ghcr.io/acme/shop:1.4.0

# Amazon ECR: short-lived token from the IAM identity (no stored password)
aws ecr get-login-password --region eu-west-1 \
  | docker login --username AWS --password-stdin 123456789012.dkr.ecr.eu-west-1.amazonaws.com
```

| Registry | Typical use |
| --- | --- |
| Docker Hub | Official public images (`postgres`, `eclipse-temurin`); pull rate limits for anonymous users |
| Amazon ECR / Artifact Registry / ACR | Private images next to your cloud (IAM, scanning, lifecycle rules) |
| GHCR / GitLab Registry | Images next to the code and the CI |
| Harbor / Nexus / Artifactory | Self-hosted; also a **pull-through cache** for Docker Hub |

## 2. A safe pipeline

![The pipeline builds the image, tests it, scans it with Trivy or Grype, pushes it with version and commit tags and deploys it by digest; a critical vulnerability stops the pipeline until the base image is updated; images live in registries such as Docker Hub, ECR, GHCR, Artifact Registry, ACR or Harbor](secure-pipeline.svg)

```bash
docker build --pull -t ghcr.io/acme/shop:1.4.0-${GIT_SHA} .       # --pull: latest patch of the base
trivy image --severity CRITICAL,HIGH --ignore-unfixed --exit-code 1 ghcr.io/acme/shop:1.4.0-${GIT_SHA}
docker push ghcr.io/acme/shop:1.4.0-${GIT_SHA}
cosign sign ghcr.io/acme/shop@sha256:…                            # optional: prove where it came from
```

## 3. Don't run as root

![If a container runs as root and an attacker escapes it, they may become root on the host; with a normal user like uid 1001 they only get an unprivileged user; a checklist adds a non-root USER, a read-only filesystem, dropped capabilities, no-new-privileges, a minimal base image and no secrets inside the image](non-root.svg)

```bash
docker run -d --name shop \
  --user 1001 \
  --read-only --tmpfs /tmp \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --memory 1g --pids-limit 200 \
  -p 8080:8080 ghcr.io/acme/shop:1.4.0
docker exec shop id          # uid=1001(app) … ✓
```

> 💡 Spring Boot writes temp files (Tomcat) to `/tmp`: with `--read-only`, give it a `tmpfs` there. Ports below 1024 need root: keep the app on **8080**.

## 4. Secrets

![Passwords in ENV, ARG, copied .env files or files deleted in a later RUN stay readable in the image layers and in docker history; instead inject them at runtime with environment variables, a secret manager, mounted secret files or BuildKit build secrets](secrets.svg)

```dockerfile
# syntax=docker/dockerfile:1
# a private Maven repo token, only during this RUN, never in a layer
RUN --mount=type=secret,id=maven_settings,target=/root/.m2/settings.xml \
    mvn -q -o package -DskipTests
```

```bash
docker build --secret id=maven_settings,src=$HOME/.m2/settings.xml -t shop .
```

## 5. When the scanner finds something

```widget
{ "type": "flow", "src": "cve-flow.json" }
```

## ⚠️ Common mistakes

| Mistake | Better |
| --- | --- |
| No `USER` (runs as root) | `useradd` + `USER 1001` |
| Passwords in `ENV`/`ARG`/copied files | Runtime env vars, secret manager, BuildKit secrets |
| Scanning only once, at build time | Scan in CI **and** regularly in production |
| `--privileged` "to make it work" | Add only the specific capability needed (or none) |
| Public repositories by default | Private by default; public only after review |
| Personal long-lived credentials in CI | Short-lived tokens, IAM roles, OIDC |
| Mounting `/var/run/docker.sock` | Avoid: it's root on the host |

## Key takeaways

- Registry = where images live; **push** from CI, **pull by digest** in production.
- **Scan** (Trivy/Grype) as a CI gate and periodically; fix with `--pull` rebuilds and dependency bumps.
- **Non-root**, **minimal base**, **read-only**, **cap-drop ALL**, **no-new-privileges**.
- **Secrets never in the image**: inject them at runtime; BuildKit secrets for build-time needs.
- If a secret leaks: **rotate first**, then investigate.

## Vocabulary

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
