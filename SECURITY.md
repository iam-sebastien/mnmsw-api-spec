# Security policy

This repository is a small web application (a Python WSGI server and a React front end) and the pipeline that builds,
scans, signs and promotes it. It runs in a private homelab cluster that is reachable only from invited devices.

## Reporting a vulnerability

Please report it privately through GitHub: open this repository's **Security** tab and choose **Report a vulnerability**.
Please do not open a public issue or pull request for it.

Say what you found, where (a file and line, or a URL path of the application), and how to reproduce it. This is a
one-person project, so replies are best effort: expect an acknowledgement within about a week, and a plain answer on what
will be done.

## What is in scope

- The code and configuration in this repository: the server in `app/`, the front end in `web/`, the Dockerfile, the
  Jenkinsfiles and the GitHub workflows.
- A secret or credential committed here (none should ever be: a secret scan runs in both GitHub Actions and the Jenkins
  build, and GitHub blocks pushes that contain one).
- A way to get the pipeline to sign or promote an image that was not built and scanned by it.

Please do not scan, probe or attack the running lab or the network behind it: it is private, runs on one home host, and is
not part of this policy.

## Supported versions

Only the latest release on `main` is supported. Fixes are made on `main` and shipped as a new release.

## What already protects the repository

- **On GitHub:** secret scanning and push protection, Dependabot alerts and security updates (Python, npm, Docker and
  GitHub Actions), CodeQL on every pull request and weekly, every Action pinned to a full commit SHA, and a required
  `test-and-build` check with one approving review before anything merges to `main`.
- **In the Jenkins build:** a secret scan of the whole git history, dependency and Dockerfile scanning, unit tests, static
  analysis, a scan of the built image, an SBOM, and a Cosign signature on the image. The cluster refuses to start an
  application image that lacks that signature.
