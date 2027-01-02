# Build the browser bundle in an isolated, pinned Node stage. The final image contains only the generated assets.
FROM docker.io/library/node:26.15.1-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS web-build
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
# Three tests read the server's own source (the routes it serves, the status allowlist); it sits beside web/ in the repository.
COPY app/main.py /app/main.py
# The tests of the signed-in pages read the files the server sends them (the interview questions, the Explore environment addresses) from the
# same place, beside web/.
COPY app/study_data /app/study_data
COPY app/environment_data /app/environment_data
RUN npm run lint \
 && npm test \
 && npm run build

# Runtime stays Python-only. The pinned base is built for amd64, the architecture of every cluster node.
FROM docker.io/library/python:3.15-slim@sha256:0f67aa500f18586fe4e9bb124c4431661e28e5254fddab76027fc8b8fc751b8a

LABEL org.opencontainers.image.source="https://github.com/iam-sebastien/mnmsw-api-spec" \
      org.opencontainers.image.description="bashdojo public portfolio and private read-only operations API"

ARG APP_RELEASE_VERSION
RUN test -n "$APP_RELEASE_VERSION"
LABEL org.opencontainers.image.version="${APP_RELEASE_VERSION}"

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# Security updates that Debian published after the base image was built. The pipeline fails on a HIGH/CRITICAL finding
# that has a fix, so a base image that lags behind the archive is brought up to date here. The base stays pinned by
# digest; the packages that end up installed are recorded in the SBOM that is signed with the image.
RUN apt-get update \
 && apt-get -y --no-install-recommends upgrade \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /srv

# Dependencies first, so this layer is reused until requirements.txt changes. Hash-checked install.
COPY requirements.txt .
# pip, setuptools and wheel are build tools: the service does not need them at run time, and the copies of msgpack,
# urllib3 and setuptools that come with them carry HIGH findings. They are removed once the dependencies are installed.
RUN pip install --require-hashes -r requirements.txt \
 && pip uninstall -y pip setuptools wheel

COPY app ./app
COPY --from=web-build /app/static/ui ./app/static/ui

# The version the service reports at "/" and in its metrics; the pipeline passes the commit or tag.
ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION}

# A numeric non-root user: Kubernetes' runAsNonRoot can only check a number. No home, no login shell.
RUN useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin app
USER 10001

EXPOSE 8080

# One worker with threads: the request counters live in the process, so several workers would each report a
# different slice of them. gunicorn keeps its heartbeat files in /tmp, so a read-only root filesystem needs a
# writable /tmp (an emptyDir).
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/healthz', timeout=2).read()"]

STOPSIGNAL SIGTERM

CMD ["gunicorn", "--bind", "0.0.0.0:8080", "--workers", "1", "--threads", "4", "--timeout", "30", "--graceful-timeout", "30", "--keep-alive", "5", "--access-logfile", "-", "app.main:app"]
