---
title: A credential removed, not guarded
date: 2026-12-05
summary: A reusable remote-access key sat in plain text in a Deployment that a read-only group could read. It was replaced by a router that holds no key at all.
tags: Incident, secrets, Tailscale
---

**Signal.** Reading the cluster before moving it to GitOps turned up a hand-applied subnet-router Deployment with a reusable, pre-approved Tailscale auth key in a plain environment variable. The read-only group has cluster-wide view access, so it could read the key, and old ReplicaSets held copies. Separately, a key had been committed in a local commit that was never pushed; it had already expired.

**Options.** Moving the key into a Secret would only relocate a reusable credential that then needs rotating every 90 days and keeping out of Git. An operator-managed Tailscale Connector needs no key: the operator mints a short-lived one for each pod from its own OAuth client.

**The order mattered.** kubectl itself travels this route. So the Connector went up beside the old router and its route was approved. The old router was scaled to zero while the Connector carried the route alone. The old objects and ReplicaSets were deleted, and only then was the old key revoked. Revoking first would have left a restarted old pod unable to re-authenticate, cutting the kubectl path before the new one was proven. The local history was squashed before the first push, so the old commit was never uploaded.

**What is left.** Route approval is still a console step outside Git, and the Connector runs one replica, so it is a single point of failure for remote kubectl.

**Lesson.** Remove a credential rather than guard it, and revoke it last.

Evidence: [mnmsw-k8s#1](https://github.com/iam-sebastien/mnmsw-k8s/pull/1), [decision log, D6](https://github.com/iam-sebastien/mnmsw-k8s/blob/main/docs/interview-decisions.md#d6-a-connector-for-the-subnet-router-not-a-deployment-with-a-key), [decision log, S6](https://github.com/iam-sebastien/mnmsw-k8s/blob/main/docs/interview-decisions.md#s6-a-plain-text-credential-found-on-the-way).
