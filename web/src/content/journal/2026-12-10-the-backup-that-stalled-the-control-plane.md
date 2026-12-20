---
title: The first backup stalled the control plane
date: 2026-12-10
summary: The nightly volume backup completed, and for about 45 seconds the control plane did not. A restore drill the next day measured what a restore costs, and what it does not prove.
tags: Incident, backups, Longhorn
---

**What ran.** A nightly Longhorn job backs up three volumes (Jenkins, the Keycloak database and Nexus) into the in-cluster object store, one at a time. The first run completed for all three: 660, 938 and 536 MiB used, in 46, 33 and 18 seconds.

**Signal.** For about 45 seconds during that run, etcd's leader fell behind on the shared disk. The API server's readiness check failed once and passed at the next sample. The controller manager on one control plane and the scheduler on another exited and were restarted by the kubelet, most likely after failing to renew their leader leases. Everything recovered by itself, and nothing was lost.

**What sampling missed.** A sampler checking every 20 to 45 seconds missed the stall; the component logs caught it. The same two components had also restarted twice earlier that night, before any backup, so this disk does this on other heavy events too. Backing up one volume at a time was not enough.

**The restore drill, 2026-12-11.** The Nexus backup was restored into a scratch volume in 59 seconds and mounted read-only by a throwaway pod. The file layout and counts matched the live volume, and the database file had the snapshot's size. The drill then deleted everything it had created, by exact name, and the original volume was untouched. The control plane stayed up, though etcd still logged hundreds of slow operations in that window, so a restore is not free either.

**What it does not prove.** Nexus was not started on the restored data, the other two volumes were not restored, and the store is on the same host as the cluster. It is a copy, not disaster recovery.

**Lesson.** Check a heavy job against the control plane's logs, not only against a periodic sample, and write down what a drill did not prove.

Evidence: [mnmsw-k8s#63](https://github.com/iam-sebastien/mnmsw-k8s/pull/63), [resilience plan, volume data](https://github.com/iam-sebastien/mnmsw-k8s/blob/main/docs/phase-4-resilience.md#7-longhorn-volume-data).
