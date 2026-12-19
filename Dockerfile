# mnmsw-api-spec. Base image pinned by digest (python:3.13-slim, amd64: every node of the cluster is amd64).
FROM docker.io/library/python:3.15-slim@sha256:b70a7fb3e60ceaf202ec9643be7d05cfddd334840ec58c54cda64242d743e41d

LABEL org.opencontainers.image.source="https://github.com/iam-sebastien/mnmsw-api-spec" \
      org.opencontainers.image.description="Sample service for the DevSecOps pipeline: build, scan, sign, deploy, promote"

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
# libsqlite3-0 is removed, not just patched: the app never uses SQLite (app/ does not import sqlite3, and gunicorn,
# its only dependency, does not either), and a library that is not there cannot be exploited or flagged. It came in
# only because the base image's Python is built with its sqlite3 module. CVE-2026-154739 and CVE-2026-154740 (HIGH,
# no Debian fix on 2026-12-19) failed the image scan. dpkg --purge, not apt-get: it fails the build if any other
# package still depends on the library, instead of silently removing that package too.
RUN apt-get update \
 && apt-get -y --no-install-recommends upgrade \
 && dpkg --purge libsqlite3-0 \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /srv

# Dependencies first, so this layer is reused until requirements.txt changes. Hash-checked install.
COPY requirements.txt .
# pip, setuptools and wheel are build tools: the service does not need them at run time, and the copies of msgpack,
# urllib3 and setuptools that come with them carry HIGH findings. They are removed once the dependencies are installed.
RUN pip install --require-hashes -r requirements.txt \
 && pip uninstall -y pip setuptools wheel

COPY app ./app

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
