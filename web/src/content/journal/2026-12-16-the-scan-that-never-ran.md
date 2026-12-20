---
title: The image scan that had never run
date: 2026-12-16
summary: A Trivy step had failed on every run since the day it was added. Fixing it surfaced two real findings with no fix available.
tags: CI, Trivy, supply chain
---

The pull-request workflow built the container image and then scanned it with Trivy. The scan step had been red on `main` and on every pull request since it was added three days earlier. It had never passed once.

**Cause.** The image was built with `load: true` and never pushed, so it existed only in the runner's Docker daemon. Trivy ran in its own container with the workspace mounted but not the Docker socket. It could not see the image, and its fallback, pulling the same name from Docker Hub, was unauthorised.

**Fix.** `docker save` writes the image to an archive in a temporary directory, and Trivy reads that archive from a read-only mount. Mounting the Docker socket would have been one line shorter, but it hands a third-party container control of the runner's daemon. Every other container in that workflow gets read-only mounts, so the archive keeps that rule. The scan policy itself (severity, exit code, ignore file, scanner digest) did not change.

**What it found.** With the step working, the scan reported two HIGH findings in Debian packages of the base image that had no fixed version yet. Nothing in the Dockerfile could fix them. They went into `.trivyignore.yaml` with a written statement of why they are not reachable in this container and an expiry date, so the build fails again on that date until someone looks.

Three days later two more SQLite findings arrived. Removing the library was tried first and failed, because a base package depends on it. They were accepted the same way, with a statement and the same expiry.

**Lesson.** A security check that has never passed is not a control. Check that a new gate can go green before relying on it being red.

Evidence: [mnmsw-api-spec#59](https://github.com/iam-sebastien/mnmsw-api-spec/pull/59), [mnmsw-api-spec#67](https://github.com/iam-sebastien/mnmsw-api-spec/pull/67).
