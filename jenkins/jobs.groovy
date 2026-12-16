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
  description('Manual CI/CD of mnmsw-api-spec: tests, build, source and image scans, SBOM, Cosign signature; UP_TO=deliver hands the image to mnmsw-api-spec-deliver. No SCM trigger by design; pull-request gates run in GitHub Actions.')
  logRotator { numToKeep(20) }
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
