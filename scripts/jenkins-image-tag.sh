#!/usr/bin/env bash
# Print the image tag for images/jenkins-controller: <jenkins version>-<first 12 hex of sha256 over Dockerfile + plugins.txt>.
#
# Why a content hash: Argo CD deploys what git says, so the tag has to be written into
# platform/jenkins/values.yaml (in mnmsw-k8s) before the cluster can use the image. A tag derived from the
# build inputs is known ahead of time, can never point at two different images, and changes exactly when the
# plugins or the base image change. The CI workflow computes it with this same script. scripts/validate.sh in
# mnmsw-k8s checks only that the tag in values.yaml is well formed; that it is the one printed here is checked
# by hand.
#
# The version is the tag in the Dockerfile's FROM line (jenkins/jenkins:<version>-<jdk>@sha256:<digest>), the same
# line Docker builds from, so it cannot drift from the image the way a separate comment did (see the Dockerfile).
#
# Usage:  scripts/jenkins-image-tag.sh        (prints e.g. 2.594-1a2b3c4d5e6f)
set -euo pipefail
dir="$(cd "$(dirname "$0")/../images/jenkins-controller" && pwd)"
sha() { if command -v sha256sum >/dev/null; then sha256sum; else shasum -a 256; fi; }
version=$(sed -nE 's|^FROM docker\.io/jenkins/jenkins:([0-9][0-9.]*)-jdk[0-9]+@sha256:[0-9a-f]{64}$|\1|p' "$dir/Dockerfile")
[ "$(printf '%s\n' "$version" | grep -c .)" = 1 ] ||
  { echo "the Dockerfile needs exactly one 'FROM docker.io/jenkins/jenkins:<version>-jdk<N>@sha256:<digest>' line" >&2; exit 1; }
hash=$(cat "$dir/Dockerfile" "$dir/plugins.txt" | sha | cut -c1-12)
echo "$version-$hash"
