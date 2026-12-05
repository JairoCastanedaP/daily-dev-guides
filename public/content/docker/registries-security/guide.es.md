# Registros y seguridad

> **En una frase:** las imágenes viven en un **registro** (Docker Hub, ECR, GHCR…), al que llegan mediante un pipeline que las **prueba, escanea y etiqueta** antes de subirlas; un contenedor seguro corre con un **usuario sin root** sobre una **base mínima**, **sin secretos dentro**, con el sistema de archivos de **solo lectura** y **sin capabilities extra**.

## 1. Registros

```bash
docker login ghcr.io -u my-user --password-stdin < token.txt
docker tag shop:dev ghcr.io/acme/shop:1.4.0
docker push ghcr.io/acme/shop:1.4.0

# Amazon ECR: token de corta duración a partir de la identidad IAM (sin contraseña guardada)
aws ecr get-login-password --region eu-west-1 \
  | docker login --username AWS --password-stdin 123456789012.dkr.ecr.eu-west-1.amazonaws.com
```

| Registro | Uso típico |
| --- | --- |
| Docker Hub | Imágenes públicas oficiales (`postgres`, `eclipse-temurin`); límites de descarga para usuarios anónimos |
| Amazon ECR / Artifact Registry / ACR | Imágenes privadas junto a tu nube (IAM, escaneo, reglas de ciclo de vida) |
| GHCR / GitLab Registry | Imágenes junto al código y al CI |
| Harbor / Nexus / Artifactory | Autoalojados; también **caché de descargas** de Docker Hub |

## 2. Un pipeline seguro

![El pipeline construye la imagen, la prueba, la escanea con Trivy o Grype, la sube con tags de versión y commit y la despliega por digest; una vulnerabilidad crítica detiene el pipeline hasta actualizar la imagen base; las imágenes viven en registros como Docker Hub, ECR, GHCR, Artifact Registry, ACR o Harbor](secure-pipeline.es.svg)

```bash
docker build --pull -t ghcr.io/acme/shop:1.4.0-${GIT_SHA} .       # --pull: último parche de la base
trivy image --severity CRITICAL,HIGH --ignore-unfixed --exit-code 1 ghcr.io/acme/shop:1.4.0-${GIT_SHA}
docker push ghcr.io/acme/shop:1.4.0-${GIT_SHA}
cosign sign ghcr.io/acme/shop@sha256:…                            # opcional: probar su origen
```

## 3. No corras como root

![Si un contenedor corre como root y un atacante escapa, puede ser root en el anfitrión; con un usuario normal como uid 1001 solo obtiene un usuario sin privilegios; una lista añade un USER sin root, sistema de archivos de solo lectura, capabilities eliminadas, no-new-privileges, una imagen base mínima y ningún secreto dentro de la imagen](non-root.es.svg)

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

> 💡 Spring Boot escribe archivos temporales (Tomcat) en `/tmp`: con `--read-only`, dale un `tmpfs` ahí. Los puertos por debajo de 1024 necesitan root: deja la app en el **8080**.

## 4. Secretos

![Las contraseñas en ENV, ARG, archivos .env copiados o archivos borrados en un RUN posterior siguen legibles en las capas y en docker history; en su lugar, inyéctalas al ejecutar con variables de entorno, un gestor de secretos, archivos de secretos montados o secretos de build de BuildKit](secrets.es.svg)

```dockerfile
# syntax=docker/dockerfile:1
# el token de un repo Maven privado, solo durante este RUN, nunca en una capa
RUN --mount=type=secret,id=maven_settings,target=/root/.m2/settings.xml \
    mvn -q -o package -DskipTests
```

```bash
docker build --secret id=maven_settings,src=$HOME/.m2/settings.xml -t shop .
```

## 5. Cuando el escáner encuentra algo

```widget
{ "type": "flow", "src": "cve-flow.json" }
```

## ⚠️ Errores comunes

| Error | Mejor |
| --- | --- |
| Sin `USER` (corre como root) | `useradd` + `USER 1001` |
| Contraseñas en `ENV`/`ARG`/archivos copiados | Variables al ejecutar, gestor de secretos, secretos de BuildKit |
| Escanear solo una vez, al construir | Escanear en CI **y** periódicamente en producción |
| `--privileged` "para que funcione" | Añadir solo la capability concreta necesaria (o ninguna) |
| Repositorios públicos por defecto | Privados por defecto; públicos solo tras revisión |
| Credenciales personales permanentes en CI | Tokens de corta duración, roles IAM, OIDC |
| Montar `/var/run/docker.sock` | Evitarlo: es root en el anfitrión |

## Puntos clave

- Registro = donde viven las imágenes; **push** desde CI, **pull por digest** en producción.
- **Escanea** (Trivy/Grype) como puerta del CI y periódicamente; arregla con rebuilds con `--pull` y subiendo dependencias.
- **Sin root**, **base mínima**, **solo lectura**, **cap-drop ALL**, **no-new-privileges**.
- **Secretos nunca en la imagen**: inyéctalos al ejecutar; secretos de BuildKit para el build.
- Si se filtra un secreto: **rota primero**, luego investiga.

## Vocabulario

```widget
{ "type": "flashcards", "src": "vocabulary.json" }
```
