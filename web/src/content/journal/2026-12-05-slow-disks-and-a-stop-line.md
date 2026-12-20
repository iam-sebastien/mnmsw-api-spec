---
title: Slow disks under etcd, and a stop line
date: 2026-12-05
summary: The control plane flapped as soon as the platform went on. The cause was disk latency under etcd, and what held was a measured gate, not a bigger push.
tags: Incident, etcd, control plane
---

The first three platform phases went onto the cluster at once. The control plane became unstable: API servers restarting, the scheduler and the controller manager in crash loops.

**Measured.** Everything that failed talks to etcd, so etcd's latency came first. Its mean write-ahead-log fsync was about 44 ms, where a healthy figure is a few milliseconds, and IO pressure on the control-plane nodes was around 40%.

**Cause.** The control-plane virtual machines and the workers share one HDD pool on one host. etcd syncs its log to disk on every committed write, so disk latency is etcd latency, and the API server waits on etcd. The third phase added a burst of image pulls, volume attachments and writes. Scaling that phase down made the control plane stable again: evidence by intervention, not only by measurement.

**Mitigation.** etcd's heartbeat went from 100 ms to 500 ms and its election timeout from 1 s to 5 s on all three control planes, keeping the usual ten-to-one ratio. The values are recorded in the kubeadm configuration so an upgrade keeps them, but they live on the nodes, not in Git. This stops a slow fsync from looking like a dead leader. It trades slower failure detection for fewer needless elections, and it does not make the disk any faster.

**The stop line.** A careful, staged restart of the third phase failed at its first step: three storage pods starting from zero took IO pressure from 15% to 51% in about 70 seconds and failed an API server readiness check once. The step was rolled back and the cluster recovered in about a minute. The rule since then: abort and scale back if control-plane IO pressure stays above 30% for about 40 seconds, or if `/readyz` fails twice. The phase was parked in Git with the reason written beside it, rather than deleted or forced.

**After.** On 2026-12-11 metrics and alerting came back as a lean stack, one filtered sync at a time, under that rule.

**Lesson.** Measure what the platform depends on before adding load to it, and gate every rollout on that measurement. The tuning is a bandage. The real fix is SSD or NVMe for the control plane.

Evidence: [mnmsw-k8s#12](https://github.com/iam-sebastien/mnmsw-k8s/pull/12), [decision log, S1 and S4](https://github.com/iam-sebastien/mnmsw-k8s/blob/main/docs/interview-decisions.md#s1-the-control-plane-flapping-on-slow-disks).
