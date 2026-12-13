# mnmsw-api-spec. Base image pinned by digest (python:3.13-slim, amd64: every node of the cluster is amd64).
FROM docker.io/library/python:3.13-slim@sha256:168d3a5d10f2152f8e8d77b6843ac82c22a846cfefeef7afdf9aa630404e82a7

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
