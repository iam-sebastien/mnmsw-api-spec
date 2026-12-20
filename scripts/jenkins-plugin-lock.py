#!/usr/bin/env python3
"""Print a fully pinned Jenkins plugin list, one `name:version` per line, for images/jenkins-controller/plugins.txt.

Why: the Jenkins chart pins only a few top-level plugins and lets jenkins-plugin-cli resolve the rest at
start. The pins can disagree with each other (chart 5.14.10: `kubernetes` 4560 needs pipeline-model-extensions
2.2277, which needs newer workflow-job / pipeline-model-api / pipeline-stage-step than `workflow-aggregator`
608 pulls in), and then Pipeline fails to load. This takes the top-level plugins and walks their required
dependencies in the Jenkins update center for ONE core version, at the latest version listed there, so every
plugin in the result satisfies every other. Redirect the output into images/jenkins-controller/plugins.txt (the
Dockerfile there installs exactly this list at BUILD time, so a Jenkins start downloads nothing), then run
scripts/jenkins-image-tag.sh and, once the image is published, put the tag it prints into
platform/jenkins/values.yaml of mnmsw-k8s by pull request. Re-run to bump plugins and review the diff. Several
plugin names contain words such as `auth` or `token`, so .gitleaks.toml exempts plugins.txt by path (the
jenkins-image workflow fails unless every line is a `name:version` pin).

Usage:  scripts/jenkins-plugin-lock.py [CORE_VERSION] [plugin ...] > images/jenkins-controller/plugins.txt
        scripts/jenkins-plugin-lock.py 2.595 kubernetes workflow-aggregator git job-dsl \
            configuration-as-code oic-auth matrix-auth pipeline-stage-view authorize-project slack \
            prometheus opentelemetry sonar github
Needs only the Python standard library and network access to updates.jenkins.io.
"""
import json
import sys
import urllib.request

# The core in images/jenkins-controller/Dockerfile (its FROM line). Keep the two the same.
DEFAULT_CORE = "2.595"
DEFAULT_TOP = [
    "kubernetes",
    "workflow-aggregator",
    "git",
    "job-dsl",
    "configuration-as-code",
    "oic-auth",
    "matrix-auth",
    "pipeline-stage-view",
    "authorize-project",
    "slack",
    # Observability: metrics for Prometheus at /prometheus/, and one trace per build sent to the OpenTelemetry
    # collector (platform/jenkins/values.yaml in mnmsw-k8s configures both).
    "prometheus",
    "opentelemetry",
    # withSonarQubeEnv in the Jenkinsfile. Added to plugins.txt by hand in #18 but not
    # here, so a re-run dropped it.
    "sonar",
    # Receives GitHub's push webhook at /github-webhook/ (checked against a shared secret) and starts the jobs that
    # build that repository: the githubPush() trigger in jenkins/jobs.groovy. Brings only github-api with it.
    "github",
]


def version_key(version: str) -> tuple:
    return tuple(int(part) for part in version.split("."))


def main() -> int:
    core = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_CORE
    top = sys.argv[2:] or DEFAULT_TOP
    url = f"https://updates.jenkins.io/update-center.actual.json?version={core}"
    with urllib.request.urlopen(url, timeout=120) as resp:  # follows the redirect to a mirror
        center = json.load(resp)
    # center["core"] is the newest core this update center offers, not the one asked for: for an LTS it is the
    # same, for a weekly it is the latest weekly. What matters is that no plugin picked needs a newer core.
    plugins = center["plugins"]

    wanted, queue = {}, list(top)
    while queue:
        name = queue.pop()
        if name in wanted:
            continue
        if name not in plugins:
            print(f"plugin {name} is not in the update center for core {core}", file=sys.stderr)
            return 1
        if version_key(plugins[name]["requiredCore"]) > version_key(core):
            print(f"plugin {name} {plugins[name]['version']} needs core {plugins[name]['requiredCore']}", file=sys.stderr)
            return 1
        wanted[name] = plugins[name]["version"]
        queue.extend(d["name"] for d in plugins[name]["dependencies"] if not d.get("optional"))

    for name in sorted(wanted):
        print(f"{name}:{wanted[name]}")
    print(f"# {len(wanted)} plugins for core {core}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
