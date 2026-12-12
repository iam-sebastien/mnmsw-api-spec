#!/usr/bin/env bash
# Print the image tag for images/ci-tools: kubectl version plus the Dockerfile's first 12 SHA-256 characters.
set -euo pipefail
cd "$(dirname "$0")/.."

version=$(sed -nE 's/^ARG KUBECTL_VERSION=v([0-9]+\.[0-9]+\.[0-9]+)$/\1/p' images/ci-tools/Dockerfile | head -1)
[ -n "$version" ] || { echo "no 'ARG KUBECTL_VERSION=v<version>' line in the Dockerfile" >&2; exit 1; }
hash=$(shasum -a 256 images/ci-tools/Dockerfile | awk '{print substr($1, 1, 12)}')
printf '%s-%s\n' "$version" "$hash"
