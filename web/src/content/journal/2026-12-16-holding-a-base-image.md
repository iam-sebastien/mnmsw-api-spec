---
title: Holding a base image on purpose
date: 2026-12-16
summary: A Dependabot bump changed a content-addressed tag that four pipeline files pin. Reverting it and pausing those updates was the safer fix.
tags: CI, Dependabot, change management
---

The CI tools image is tagged from its own contents: the kubectl version plus the first twelve hex characters of the Dockerfile's SHA-256. Any byte that changes in the Dockerfile changes the tag, and the Jenkins pipelines pin that tag.

Dependabot bumped the base image digest in that Dockerfile. The expected tag changed, the pins did not, and the workflow that publishes the image checks the pins first. It failed, so the new image was never built, and every pull request that touched a Jenkinsfile now failed the same check.

**Two options.** Publish the new image and move every pin, or put the Dockerfile back and stop Dependabot from bumping it.

**Choice: hold the base image.**

- The first pull of a new tools image is a cold pull on the shared disk, which had stalled the control plane before, and the new base changed every layer.
- Publishing and moving the pins are not atomic. A pin-only change does not trigger the publish, and the Jenkins build started by the merge could reference a tag that did not exist yet.
- Nothing needed the new base. A stale digest cost less than an unplanned pull.

The reason sits next to the `ignore` rule in the Dependabot configuration. The trade-off is explicit: that image gets no automatic base updates, so a bump is now a deliberate pull request that moves the digest and every pin together, merged when the cluster is quiet.

**Lesson.** Automated updates are only safe for things they can change completely. When one change has to land in several places at once, a person should make it.

Evidence: [mnmsw-api-spec#57](https://github.com/iam-sebastien/mnmsw-api-spec/pull/57).
