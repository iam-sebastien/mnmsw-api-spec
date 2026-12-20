---
title: Two load balancers that would not get an address
date: 2026-12-05
summary: Traefik's address stayed pending for two different reasons while the platform went on. Both were things that already existed and failed without an error.
tags: Incident, MetalLB, networking
---

**First: a Service the manifests did not describe.** Traefik's Service sat at `<pending>`. The old ingress-nginx Service had been switched to `LoadBalancer` by hand (its manifest says `NodePort`) with the same address hard-coded. The MetalLB pool has `autoAssign: false`, but that stops automatic assignment, not an explicit request, so the old Service claimed the address the moment the pool existed. Removing the field alone would not have released it, because MetalLB keeps an allocation a Service already holds. Setting the Service back to what its manifest declares released it.

**Second: an annotation that was ignored.** Traefik's and the DNS server's Services stayed pending, and the MetalLB controller logged `no available IPs`. The installed MetalLB, v0.14.5, only reads the `metallb.universe.tf/` annotation prefix. The newer `metallb.io/` prefix from the current documentation was ignored without an error, so MetalLB saw no explicit request, fell back to automatic assignment, and the pool refused. A small pull request switched the prefix, with a note to move to the new one when MetalLB is upgraded.

**Lesson.** List what already exists before adding to it: every existing LoadBalancer Service, before creating a pool. Check the installed version before following current documentation. A live object that differs from its manifest is exactly the drift GitOps exists to remove, and this one was outside Argo CD. Settings that are ignored silently are also why CI renders and schema-checks every pinned chart.

Evidence: [mnmsw-k8s#8](https://github.com/iam-sebastien/mnmsw-k8s/pull/8), [decision log, S3 and S5](https://github.com/iam-sebastien/mnmsw-k8s/blob/main/docs/interview-decisions.md#s3-a-stray-loadbalancer-service-held-traefiks-address).
