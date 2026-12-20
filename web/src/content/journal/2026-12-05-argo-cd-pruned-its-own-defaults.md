---
title: Argo CD pruned its own defaults
date: 2026-12-05
summary: The first sync of Argo CD's own settings deleted the installer's defaults. A diff had shown it would; a comment in the code said it would not.
tags: Incident, Argo CD, GitOps
---

**Signal.** The first sync of the `argocd-config` Application deleted installer defaults from `argocd-cm`: the resource exclusions and customizations that stop the controller watching noisy objects such as Endpoints and Leases.

**Cause.** A comment in the kustomization said Server-Side Apply leaves every field outside Git alone. That is not true for an object first created with `kubectl apply`. Before its first server-side apply, Argo CD runs a client-side apply migration: it adopts the fields the original install recorded as its own, and the apply then removes every adopted field that Git does not list.

**The signal that was dismissed.** A client-side `kubectl diff` of the same manifests had shown those lines being removed. It was waved off because the comment said otherwise.

**Fix.** The keys were restored by hand from the upstream install manifest for the running Argo CD version. Nothing was lost for good, because they matched the installer defaults. The Application now sets `DisableClientSideApplyMigration=true`, with a note to switch to the newer spelling on upgrade. The comment was corrected, the runbook gained a "back up `argocd-cm` first" step, and the rollback re-applies the defaults under a separate field manager so this Application can never prune them again.

**Lesson.** Trust the diff over the comment, and back up a live object before the first sync that adopts it.

Evidence: [mnmsw-k8s#11](https://github.com/iam-sebastien/mnmsw-k8s/pull/11), [decision log, S2](https://github.com/iam-sebastien/mnmsw-k8s/blob/main/docs/interview-decisions.md#s2-argo-cd-pruned-its-own-installer-defaults).
