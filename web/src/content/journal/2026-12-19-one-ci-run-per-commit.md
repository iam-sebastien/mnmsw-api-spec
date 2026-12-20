---
title: One CI run per commit
date: 2026-12-19
summary: The pipeline had split build, sign and deliver into separate manual runs. Putting them back into one run is what makes build-once hold.
tags: Jenkins, GitOps, delivery
---

"Build once" describes what happens after CI: dev, staging and production receive the same signed digest and nothing is rebuilt for them. CI itself should run once per commit, from the source checks to the signature.

An earlier change had split CI into separate runs. One image needed three: build, then sign, then deliver, each started by hand with the image reference copied from the run before. Each run repeated the source checks against the newest `main`, not the commit the image came from. One delivery failed with "no signatures found" because nobody had run the signing step in between.

**Change.** One run now does everything up to the stage it is asked for, and `deliver` is the default, so a run started by a webhook or by "Build Now" goes all the way. Reusing an existing image is kept for recovery only, for example to sign an image whose signing step failed. Such a run builds nothing and skips the checks, which belong to the run that built it. A test keeps the job's parameter list in sync with the Jenkinsfile.

**Follow-up.** The next day the dev promotion stopped waiting for a person: a GitOps workflow approves the pipeline's dev pull request and enables auto-merge once checks pass. Staging and production are still merged by hand, and closing a promotion pull request rejects that release.

**Lesson.** When the runbook and the pipeline disagree, the runbook usually describes the intended design. Make the pipeline match it.

Evidence: [mnmsw-api-spec#70](https://github.com/iam-sebastien/mnmsw-api-spec/pull/70), [mnmsw-api-spec#71](https://github.com/iam-sebastien/mnmsw-api-spec/pull/71), [mnmsw-k8s#152](https://github.com/iam-sebastien/mnmsw-k8s/pull/152).
