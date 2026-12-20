// Jenkins jobs, loaded by the seed job (mnmsw-api-spec-seed, jenkins/seed.Jenkinsfile) with Job DSL.
//
// Job DSL REWRITES each job's configuration from this file on every seed run, and the seed runs after every
// change on main. A job property that only a Jenkinsfile declares (its `parameters` block) is therefore wiped
// by each seed run, and the job shows "Build Now" instead of "Build with Parameters" until a build has run.
// So every job's parameters are declared here too. The Jenkinsfiles keep theirs: Declarative drops a
// parameter that the previous build's Jenkinsfile declared and the current one does not (pipeline-model-definition
// 2.2293.v6e7193cec599, Utils.getParametersToApply), which would wipe them again on the next build.
// tests/test_jenkins_parameters.py fails when the two copies differ.

pipelineJob('smoke-test') {
  description('Proves the Jenkins agent path: starts an agent pod, runs three steps, then deletes the pod. Manual only.')
  logRotator { numToKeep(10) }
  definition {
    cps {
      sandbox(true)
      script('''
        pipeline {
          agent { label 'jenkins-jenkins-agent' }
          options { timeout(time: 5, unit: 'MINUTES') }
          stages {
            stage('Where am I') {
              steps { sh 'hostname; id; uname -m; java -version 2>&1 | head -1; git --version' }
            }
            stage('Workspace is writable') {
              steps { sh 'echo smoke-test-ok > result.txt && cat result.txt' }
            }
            stage('Result') {
              steps { echo 'An agent pod started, connected, ran its steps and will now be deleted.' }
            }
          }
        }
      ''')
    }
  }
}

pipelineJob('mnmsw-api-spec') {
  description('CI of mnmsw-api-spec in one run: source checks, tests, build, image scan, SBOM, Cosign signature, then the hand-over to mnmsw-api-spec-deliver (UP_TO=deliver, the default). A push to main starts it (GitHub webhook); such a run delivers to dev only, and promotion to staging stays a decision for a person. Pull-request gates run in GitHub Actions.')
  logRotator { numToKeep(20) }
  // GitHub's push webhook (mnmsw-k8s: the github plugin, the shared secret it checks, and the Funnel path that is the only
  // part of Jenkins on the internet). On a push the plugin asks this job to poll its own branch, */main, so a push to any
  // other branch starts nothing. Such a build has no person behind it and runs as mnmsw-ci (authorize-project in
  // mnmsw-k8s), never as SYSTEM.
  properties {
    pipelineTriggers {
      triggers {
        githubPush()
      }
    }
  }
  // The same parameters, in the same order, as the parameters block of Jenkinsfile (tests/test_jenkins_parameters.py).
  parameters {
    choiceParam('UP_TO', ['deliver', 'sign', 'scan', 'build', 'test'],
      'How far this run goes. deliver, the default, is the whole pipeline: source checks, tests, build, image scan, signature, then the hand-over to mnmsw-api-spec-deliver. sign, scan, build and test stop after that stage, to try it alone.')
    stringParam('IMAGE_REF', '',
      'Recovery only, normally empty. An image an earlier run built and pushed, registry.lab.internal/mnmsw-api-spec@sha256:<64 hex> (the image-ref.txt artifact of the run that built it). The run reuses it instead of building and skips the source checks and tests. Needs UP_TO=scan, sign or deliver.')
    stringParam('IMAGE_TAG', '',
      'Recovery only, with IMAGE_REF: the tag that run gave the image (its image-tag.txt).')
    choiceParam('DELIVER_UP_TO', ['qa', 'staging', 'dev'],
      'Only with UP_TO=deliver: how far the delivery job mnmsw-api-spec-deliver goes. qa is the whole job: dev, staging, then the ZAP scan of staging. Production is not part of it: after QA, run mnmsw-api-spec-signoff, then mnmsw-api-spec-release. The first time choose dev, which needs no ZAP image.')
  }
  definition {
    cpsScm {
      scm {
        git {
          remote { url('https://github.com/iam-sebastien/mnmsw-api-spec.git') }
          branch('*/main')
        }
      }
      scriptPath('Jenkinsfile')
      lightweight(true)
    }
  }
}

pipelineJob('mnmsw-api-spec-deliver') {
  description('Verifies a signed image, promotes it through dev and staging and runs the OpenAPI-aware ZAP scan (UP_TO=qa: the QA walk). Production is promoted later by mnmsw-api-spec-release, after the QA sign-off in mnmsw-api-spec-signoff. Newer deliveries supersede older waiting deliveries.')
  logRotator { numToKeep(20) }
  // The same parameters, in the same order, as the parameters block of Jenkinsfile.deliver (tests/test_jenkins_parameters.py).
  parameters {
    stringParam('IMAGE_REF', '',
      'The image to deliver, by DIGEST: registry.lab.internal/mnmsw-api-spec@sha256:<64 hex characters>. Filled in by the build job.')
    stringParam('IMAGE_TAG', '',
      'The tag that build gave the image, <VERSION>-<12 hex>-<build number>, for example 0.1.0-c854ab69546e-11. The running service reports it as its version, which is how this job knows the new image is the one answering.')
    stringParam('UPSTREAM_BUILD_URL', '',
      'The build URL that handed this image to delivery. Used only for traceability in the build description and promotion PRs.')
    choiceParam('UP_TO', ['dev', 'staging', 'qa'],
      'The last part to run: dev, staging, or qa (staging plus the ZAP scan). Production is not here: after the QA sign-off (mnmsw-api-spec-signoff) it is the job mnmsw-api-spec-release. The first time, go one part at a time: the ZAP pod pulls a 1 GiB image onto the node labelled lab.internal/zap-ready, with the control plane calm.')
  }
  definition {
    cpsScm {
      scm {
        git {
          remote { url('https://github.com/iam-sebastien/mnmsw-api-spec.git') }
          branch('*/main')
        }
      }
      scriptPath('Jenkinsfile.deliver')
      lightweight(true)
    }
  }
}

pipelineJob('mnmsw-api-spec-signoff') {
  description('A person says QA passed for the image staging runs; the job records that as a signed attestation on the image digest. Manual only. Newer sign-offs supersede older waiting ones.')
  logRotator { numToKeep(20) }
  // The same parameters, in the same order, as the parameters block of Jenkinsfile.signoff (tests/test_jenkins_parameters.py).
  parameters {
    stringParam('IMAGE_REF', '',
      'The image QA passed for, by DIGEST: registry.lab.internal/mnmsw-api-spec@sha256:<64 hex characters>. It must be the digest staging runs now.')
    stringParam('IMAGE_TAG', '',
      'The tag that build gave the image, <VERSION>-<12 hex>-<build number>, for example 0.1.0-c854ab69546e-11. The running service reports it as its version.')
  }
  definition {
    cpsScm {
      scm {
        git {
          remote { url('https://github.com/iam-sebastien/mnmsw-api-spec.git') }
          branch('*/main')
        }
      }
      scriptPath('Jenkinsfile.signoff')
      lightweight(true)
    }
  }
}

pipelineJob('mnmsw-api-spec-release') {
  description('Production: checks the signature and the signed QA sign-off of an image, waits for approval, then opens the production pull request. Manual only, days after QA if need be. Newer releases supersede older waiting ones.')
  logRotator { numToKeep(20) }
  // The same parameters, in the same order, as the parameters block of Jenkinsfile.release (tests/test_jenkins_parameters.py).
  parameters {
    stringParam('IMAGE_REF', '',
      'The image to release, by DIGEST: registry.lab.internal/mnmsw-api-spec@sha256:<64 hex characters>. The build that was signed off in mnmsw-api-spec-signoff.')
    stringParam('IMAGE_TAG', '',
      'The tag that build gave the image, <VERSION>-<12 hex>-<build number>, for example 0.1.0-c854ab69546e-11. The running service reports it as its version, which is how this job knows the new image is the one answering.')
  }
  definition {
    cpsScm {
      scm {
        git {
          remote { url('https://github.com/iam-sebastien/mnmsw-api-spec.git') }
          branch('*/main')
        }
      }
      scriptPath('Jenkinsfile.release')
      lightweight(true)
    }
  }
}
