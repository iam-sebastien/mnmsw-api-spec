# Tools shared by the Jenkins pipelines: kubectl, Helm, kubeconform, Gitleaks, Cosign, Ruby, Git and curl.
# Versions are pinned by version and SHA-256; the base image is pinned by digest. Debian package versions are pinned
# too, so two serialized publishes cannot silently produce different images from a moving mirror.
# Built for amd64, matching the homelab nodes. Its tag is derived from this Dockerfile.
FROM docker.io/library/debian@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0

ARG KUBECTL_VERSION=v1.34.13
ARG KUBECTL_SHA256=b4bb494e9466a7a94bb851414548bc0d3e2f8da90757e6eccc3371e648648591
ARG HELM_VERSION=v4.3.2
ARG HELM_SHA256=d1c0278d46beab79582d7e50f5b3dc206944ba8e577cde618513fd07daa53983
ARG KUBECONFORM_VERSION=v0.8.0
ARG KUBECONFORM_SHA256=9bc2bffbf71f261128533edaf912153948b7ff238f9a531ae6d34466ec287883
ARG GITLEAKS_VERSION=8.30.1
ARG GITLEAKS_SHA256=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
ARG COSIGN_VERSION=v3.1.6
ARG COSIGN_SHA256=318a99ade4156a0c4113aa983b46c0a0830fa7896a096c63121ee47b610a94c6

ARG CA_CERTIFICATES_VERSION=20250419+deb13u1
ARG CURL_VERSION=8.14.1-2+deb13u7
ARG GIT_VERSION=1:2.47.3-0+deb13u1
ARG RUBY_VERSION=1:3.3+b1

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates=${CA_CERTIFICATES_VERSION} \
      curl=${CURL_VERSION} \
      git=${GIT_VERSION} \
      ruby=${RUBY_VERSION} \
 && rm -rf /var/lib/apt/lists/*

RUN set -eux; cd /tmp; \
    curl -fsSLO "https://dl.k8s.io/release/${KUBECTL_VERSION}/bin/linux/amd64/kubectl"; \
    echo "${KUBECTL_SHA256}  kubectl" | sha256sum -c -; \
    install -m 0755 kubectl /usr/local/bin/kubectl; \
    \
    curl -fsSLO "https://get.helm.sh/helm-${HELM_VERSION}-linux-amd64.tar.gz"; \
    echo "${HELM_SHA256}  helm-${HELM_VERSION}-linux-amd64.tar.gz" | sha256sum -c -; \
    tar -xzf "helm-${HELM_VERSION}-linux-amd64.tar.gz" -C /usr/local/bin --strip-components=1 linux-amd64/helm; \
    \
    curl -fsSL -o kubeconform.tgz "https://github.com/yannh/kubeconform/releases/download/${KUBECONFORM_VERSION}/kubeconform-linux-amd64.tar.gz"; \
    echo "${KUBECONFORM_SHA256}  kubeconform.tgz" | sha256sum -c -; \
    tar -xzf kubeconform.tgz -C /usr/local/bin kubeconform; \
    \
    curl -fsSL -o gitleaks.tgz "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz"; \
    echo "${GITLEAKS_SHA256}  gitleaks.tgz" | sha256sum -c -; \
    tar -xzf gitleaks.tgz -C /usr/local/bin gitleaks; \
    \
    curl -fsSL -o /usr/local/bin/cosign "https://github.com/sigstore/cosign/releases/download/${COSIGN_VERSION}/cosign-linux-amd64"; \
    echo "${COSIGN_SHA256}  /usr/local/bin/cosign" | sha256sum -c -; \
    chmod 0755 /usr/local/bin/cosign; \
    \
    rm -rf /tmp/*; \
    kubectl version --client; helm version --short; kubeconform -v; gitleaks version; cosign version; ruby -v; git --version; curl --version

RUN useradd --uid 1000 --create-home --shell /bin/bash ci
USER 1000
ENV HOME=/home/ci
WORKDIR /home/ci
