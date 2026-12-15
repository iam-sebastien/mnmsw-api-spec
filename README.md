# mnmsw-api-spec DevSecOps Pipeline

## Run the tests

```bash
python3 -m unittest discover -s tests -t . -v
```

With coverage (what the pipeline hands to SonarQube): `pip install -r requirements-dev.txt`, then
`coverage run -m unittest discover -s tests -t . && coverage xml`.

## Image

```bash
docker build --build-arg APP_VERSION=local --build-arg APP_RELEASE_VERSION="$(cat VERSION)" -t mnmsw-api-spec .
docker run --rm -p 8080:8080 mnmsw-api-spec
```

### End-to-end flow

This repository documents the complete boundary between CI and CD. The CI diagram comes
first: it shows how a developer push becomes a validated, scanned and signed artifact.
The CD diagram follows: it shows how the separate deployment repository consumes that
artifact and manages GitOps delivery.

![mnmsw-api-spec CI to CD boundary](docs/ci-to-cd-boundary-preview.svg)

The primary diagram shows the developer push, pull-request validation, Jenkins CI build,
security gates, signed artifact contract and handoff to the separate CD repository.

![mnmsw-api-spec CI/CD companion flow](docs/ci-cd-flow.svg)

## Infrastructure Where This Code Runs

The CI/CD platform runs on a 7-node Kubernetes v1.34 cluster hosted on a high-availability
Proxmox VE layer over Dell PowerEdge infrastructure, with Tailscale zero-trust access,
Longhorn storage, NGINX ingress and platform observability.

Deployment infrastructure: [mnmsw-k8s](https://github.com/iam-sebastien/mnmsw-k8s).

![Enterprise-grade Proxmox and Kubernetes homelab architecture](docs/cluster-architecture.png)
