// CI/CD pipeline for the sample service. Jenkins provisions this job from jenkins/jobs.groovy using
// the seed job bootstrapped in platform/jenkins/values.yaml of mnmsw-k8s.
//
//   Source      Gitleaks: secrets anywhere in the git history    mnmsw-api-spec-ci-tools
//   SCA         Trivy: vulnerable dependencies, misconfigured      Trivy                 (big)
//               Dockerfile, dependency licences
//   Test        unit tests with coverage                         python image          (small)
//   SAST        SonarQube: static analysis of the code, with      sonar-scanner         (~400 MB)
//               the coverage the tests just wrote (so it runs
//               AFTER the tests, not before them)
//   Build       build the Dockerfile and push it to Nexus        Kaniko                (25 MB)
//   Scan        Trivy on the pushed image, and its SBOM          Trivy                 (big)
//   Sign        Cosign signs the image, attests the SBOM, and    Cosign                (small)
//               checks both again
//   Deliver     with UP_TO=deliver: hands the signed image to     (no pod)
//               the job mnmsw-api-spec-deliver, which opens
//               the pull requests for dev and staging and runs
//               DAST against staging with OWASP ZAP (Jenkinsfile.deliver);
//               DELIVER_UP_TO says how far it goes (default qa: all of
//               it; a run started by a GitHub push goes to dev only).
//               Production is a promotion of its own, later: the QA
//               sign-off (job mnmsw-api-spec-signoff), then the job
//               mnmsw-api-spec-release
//
// The source checks run on every run that builds an image and cannot be disabled by a build parameter (a recovery run
// that reuses IMAGE_REF builds nothing and skips them, see below). Gitleaks fails on any finding.
// Trivy and SonarQube fail on findings or quality gate failures. SonarQube uses the Jenkins global installation
// `SonarQube` for its address and the Secret `jenkins-credentials` in the `ci` namespace for its token (see below).
// Success and failure notifications use the Slack plugin with the Secret Text credential `slack-ci-token`.
// The image tag is <VERSION>-<12 hex of the commit>-<build number>, for example 0.1.0-c854ab69546e-11: the SemVer from the
// VERSION file, then the identity of this build. The build's name in Jenkins shows the same.
//
// ONE RUN IS THE WHOLE CI PIPELINE. With the default UP_TO=deliver a run does the source checks, the tests, the build,
// the image scan and the signature, then hands the image to the delivery job. The image is built once, here: every
// promotion after it (dev, staging, production) moves that same signed digest and never rebuilds. A smaller UP_TO stops
// earlier, to try a stage alone; each run goes UP TO the stage it names and builds first when that stage needs an image.
// IMAGE_REF and IMAGE_TAG are for recovery only: they reuse an image an earlier run built and pushed, for example to
// sign it after a signing failure, without rebuilding it. Such a run skips the source checks and the tests: they belong
// to the commit that image was built from, and they passed in the run that built it (a run builds only after they pass).
//
// Registry and signing Secrets in the `ci` namespace:
//   registry-push  a Docker config.json for registry.lab.internal      scripts/seal-registry-push.sh in mnmsw-k8s
//                  required to push; without it UP_TO=build makes a local-only image, while scan/sign/deliver fail
//   cosign-key     cosign.key + its password + cosign.pub               scripts/seal-cosign-key.sh in mnmsw-k8s
//                  required when UP_TO is sign or deliver; otherwise signing fails
//   jenkins-credentials  key sonarqube-token: a SonarQube Project Analysis Token for `mnmsw-api-spec`
//                  scripts/seal-jenkins-credentials.sh in mnmsw-k8s; required by the SAST stage, whose pod does not start without it
// The SAST pod reads that token from the Secret itself (SONAR_TOKEN), not from Jenkins' credential store. A build runs
// as the account `mnmsw-ci` when no person started it, and Jenkins looks a credential up as the job's identity, which
// is `mnmsw-ci` too; the global store is readable only by SYSTEM, so the Jenkins credential
// `sonarqube-mnmsw-sample-app` is invisible to every build (the scan then fails with HTTP 401). The Jenkins global
// installation named `SonarQube` still gives the scanner the server address.
//
// Trivy fails the run on HIGH or CRITICAL findings, including findings that do not yet have a fix. A finding that has
// no fix yet can only be accepted in the reviewed `.trivyignore.yaml` at the repository root: one entry per CVE, with a
// statement and an `expired_at` date, so the exception comes back for review. The image scan reads that file. An
// image that is pushed but not signed has not passed.
//
// A signed image here carries a key-based Cosign signature with NO public transparency log: this cluster has no
// OIDC identity for keyless signing, and the registry is private, so uploading image names to the public log
// would only leak them. Verification therefore passes --insecure-ignore-tlog (the flag is named for what it does:
// there is no log entry to check). The public key is platform/jenkins/cosign.pub in mnmsw-k8s.
// Cosign is pinned to v3.1.6, whose `sign` and `attest` still accept the deprecated flags used below (they are
// removed in Cosign v4). The old signature format is used on purpose: it is a plain image tag (`sha256-<digest>.sig`)
// that any registry stores, while the newer bundle format needs the OCI "referrers" API, which Nexus Community
// Edition may not have (not checked).
//
// Every container but Kaniko runs as uid 1000 with no privileges, and every container states requests and limits
// (the cluster's admission policies and the `ci` quota ask for that). KANIKO RUNS AS ROOT inside its container: it
// unpacks the base image into its own filesystem, which a non-root user cannot do. It is not privileged and has only
// the container runtime's default capabilities, so the namespace's Pod Security level (baseline) admits it, and the
// cluster's run-as-non-root policy (warn and audit only) warns about it. Kaniko's own documentation says it does not
// make untrusted builds safe: this pipeline builds only code from this repository's main branch.
// Tool images are pinned by digest; the CI tools image uses its content-hash tag, which the
// ci-tools-image workflow never overwrites.

// The JNLP agent image is defined once so every pod template uses the same digest. It is pullable by
// tag or digest; the digest is what makes the pod template reproducible. A method keeps it visible from
// the CPS helper methods below (a `def` local at script scope is not visible inside a method in Groovy).
def jnlpImage() {
  return 'docker.io/jenkins/inbound-agent:3396.ve02b_5cde31b_2-5-jdk25@sha256:f4199977fecfc539e8e79158e962531845f241d8f7b0b32ee5fc1369f7144c16'
}

// One place for the Slack credential and the failOnError policy. A missing `slack-ci-token` logs a warning and never
// fails a build: notifications are useful, but they are not a gate.
def slackNotify(String color, String text) {
  slackSend(channel: '#ci-builds', color: color, message: text,
            tokenCredentialId: 'slack-ci-token', botUser: true, failOnError: false)
}

// How far this run goes. A run that Jenkins starts before it knows the parameters gets deliver, the parameter's default.
def reaches(String stageName) {
  def order = ['test': 1, 'build': 2, 'scan': 3, 'sign': 4, 'deliver': 5]
  return order[params.UP_TO ?: 'deliver'] >= order[stageName]
}

// A recovery run: IMAGE_REF names an image an earlier run built, so this run builds nothing (see the header).
def reusesImage() {
  return (params.IMAGE_REF ?: '').trim() != ''
}

pipeline {
  agent none

  // Declared in jenkins/jobs.groovy too, in the same order: each seed run rewrites the job from that file.
  // Change both; tests/test_jenkins_parameters.py fails when they differ.
  parameters {
    // The first choice is the default, and the default is what a run gets when nobody picks: the whole pipeline.
    choice(name: 'UP_TO', choices: ['deliver', 'sign', 'scan', 'build', 'test'],
           description: 'How far this run goes. deliver, the default, is the whole pipeline: source checks, tests, build, image scan, signature, then the hand-over to mnmsw-api-spec-deliver. sign, scan, build and test stop after that stage, to try it alone.')
    string(name: 'IMAGE_REF', defaultValue: '',
           description: 'Recovery only, normally empty. An image an earlier run built and pushed, registry.lab.internal/mnmsw-api-spec@sha256:<64 hex> (the image-ref.txt artifact of the run that built it). The run reuses it instead of building and skips the source checks and tests. Needs UP_TO=scan, sign or deliver.')
    string(name: 'IMAGE_TAG', defaultValue: '',
           description: 'Recovery only, with IMAGE_REF: the tag that run gave the image (its image-tag.txt).')
    choice(name: 'DELIVER_UP_TO', choices: ['qa', 'staging', 'dev'],
           description: 'Only with UP_TO=deliver: how far the delivery job mnmsw-api-spec-deliver goes. qa is the whole job: dev, staging, then the ZAP scan of staging. Production is not part of it: after QA, run mnmsw-api-spec-signoff, then mnmsw-api-spec-release. The first time choose dev, which needs no ZAP image.')
  }

  options {
    // Two Trivy scans (each now reads the shared PVC cache), SonarQube, Kaniko, and the signing step. 30 minutes
    // left no room for a cold cache or a slow registry on the shared HDD.
    timeout(time: 60, unit: 'MINUTES')
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20'))
  }

  environment {
    REGISTRY        = 'registry.lab.internal'
    IMAGE_NAME      = 'mnmsw-api-spec'
    // 1 = fail the source and image scans for every HIGH or CRITICAL issue.
    TRIVY_EXIT_CODE = '1'
  }

  stages {
    stage('Declarative: Checkout SCM') {
      agent {
        kubernetes {
          yaml """
apiVersion: v1
kind: Pod
spec:
  automountServiceAccountToken: false
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    runAsGroup: 1000
    fsGroup: 1000
    seccompProfile: { type: RuntimeDefault }
  containers:
    - name: jnlp
      image: ${jnlpImage()}
      resources:
        requests: { cpu: 100m, memory: 256Mi }
        limits: { cpu: 500m, memory: 512Mi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
"""
        }
      }
      steps {
        script {
          // Every run is named after the SemVer in VERSION (the checkout above put the file in the workspace), so the
          // build list shows which version a run belongs to. The stage that pushes an image makes it the full tag.
          currentBuild.displayName = "#${env.BUILD_NUMBER} ${readFile('VERSION').trim()}"
        }
        echo 'Repository checkout completed before source checks.'
      }
    }

    stage('Check pipeline request') {
      steps {
        script {
          def suppliedRef = (params.IMAGE_REF ?: '').trim()
          def suppliedTag = (params.IMAGE_TAG ?: '').trim()
          // Normal runs leave both empty and build. Both set = a recovery run (see the header).
          if (suppliedTag && !suppliedRef) {
            error('IMAGE_TAG goes with IMAGE_REF. Leave both empty to build a new image.')
          }
          if (suppliedRef && !reaches('scan')) {
            error("IMAGE_REF reuses an image that is already built, so UP_TO must be scan, sign or deliver, not ${params.UP_TO}. Leave IMAGE_REF empty to build.")
          }
          if (suppliedRef && !(suppliedRef ==~ 'registry\\.lab\\.internal/mnmsw-api-spec@sha256:[0-9a-f]{64}')) {
            error('IMAGE_REF must be registry.lab.internal/mnmsw-api-spec@sha256:<64 lowercase hex characters>.')
          }
          if (suppliedRef && !(suppliedTag ==~ '[0-9]+\\.[0-9]+\\.[0-9]+[A-Za-z0-9._-]*-[0-9a-f]{12}-[0-9]+')) {
            error('IMAGE_TAG must be the tag paired with IMAGE_REF, for example 0.1.0-c854ab69546e-11.')
          }
          if (suppliedRef) {
            env.IMAGE_REF = suppliedRef
            env.IMAGE_TAG = suppliedTag
            currentBuild.displayName = "#${env.BUILD_NUMBER} ${env.IMAGE_TAG} (reuse)"
            echo "REUSING ${env.IMAGE_REF}: no build, and no source checks or tests (they passed in the run that built it)."
          }
        }
      }
    }

    stage('Source: secrets in the git history (Gitleaks)') {
      when {
        beforeAgent true
        expression { !reusesImage() }
      }
      agent {
        kubernetes {
          yaml """
apiVersion: v1
kind: Pod
spec:
  automountServiceAccountToken: false
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    runAsGroup: 1000
    fsGroup: 1000
    seccompProfile: { type: RuntimeDefault }
  containers:
    - name: jnlp
      image: ${jnlpImage()}
      resources:
        requests: { cpu: 100m, memory: 256Mi }
        limits: { cpu: 500m, memory: 512Mi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
    - name: tools
      image: ghcr.io/iam-sebastien/mnmsw-api-spec-ci-tools:1.34.13-8c42e59871b9
      command: ["sleep"]
      args: ["infinity"]
      resources:
        requests: { cpu: 250m, memory: 512Mi }
        limits: { cpu: "1", memory: 1Gi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
"""
        }
      }
      steps {
        container('tools') {
          // The whole history, not only this commit: a secret removed in a later commit is still in the history. The
          // finding is redacted in the log. Unlike the two scanners below this one FAILS the run: there is no
          // acceptable secret to leave in a repository.
          sh 'gitleaks git --verbose --redact --no-banner .'
        }
      }
    }

    stage('SCA | Source dependencies, Dockerfile & licences (Trivy)') {
      when {
        beforeAgent true
        expression { !reusesImage() }
      }
      agent {
        kubernetes {
          yaml """
apiVersion: v1
kind: Pod
spec:
  automountServiceAccountToken: false
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    runAsGroup: 1000
    fsGroup: 1000
    seccompProfile: { type: RuntimeDefault }
  volumes:
    # In memory: Trivy's client cache (the misconfiguration checks, a few MB) and its temporary files. The
    # vulnerability database is not here at all: it lives on the in-cluster Trivy server (mnmsw-k8s,
    # platform/trivy-server), in memory too, because every VM's disk is the HDD that etcd uses.
    - name: tmp
      emptyDir: { medium: Memory, sizeLimit: 1Gi }
  containers:
    - name: jnlp
      image: ${jnlpImage()}
      resources:
        requests: { cpu: 100m, memory: 256Mi }
        limits: { cpu: 500m, memory: 512Mi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
    - name: trivy
      image: ghcr.io/aquasecurity/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
      command: ["sleep"]
      args: ["3600"]
      env:
        - { name: HOME, value: /tmp }
        - { name: TRIVY_CACHE_DIR, value: /tmp/trivy-cache }
        # Client/server mode: the scans ask this server which packages are vulnerable. Its token is the server's own
        # copy, sealed for `ci` by mnmsw-k8s scripts/seal-trivy-server-token.sh; Trivy reads TRIVY_TOKEN itself.
        - { name: TRIVY_SERVER, value: "http://trivy-server.trivy-system.svc:4954" }
        - name: TRIVY_TOKEN
          valueFrom:
            secretKeyRef: { name: trivy-server-token, key: token }
      resources:
        requests: { cpu: 250m, memory: 512Mi }
        limits: { cpu: "1", memory: 2Gi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
        readOnlyRootFilesystem: true
      volumeMounts:
        - { name: tmp, mountPath: /tmp }
"""
        }
      }
      steps {
        echo 'SCA: Trivy checks dependency vulnerabilities, Dockerfile misconfiguration, and dependency licences. HIGH/CRITICAL findings fail the build.'
        container('trivy') {
          // vuln: the pinned dependencies with a known fix. misconfig: the Dockerfile. license: the licences of those
          // dependencies. Secrets are Gitleaks' job (the stage before), so the secret scanner is off. This is the same
          // image and flags are reused by the later image scan. --server: the database is on the Trivy server, and
          // scripts/trivy-db-check.sh first refuses a server whose database is missing, half-downloaded or more than
          // three days old.
          sh '''
            trivy --version
            sh scripts/trivy-db-check.sh
            trivy fs --no-progress --server "$TRIVY_SERVER" \
              --scanners vuln,misconfig,license \
              --severity HIGH,CRITICAL \
              --skip-dirs .git \
              --exit-code "$TRIVY_EXIT_CODE" \
              .
          '''
        }
      }
    }

    stage('Test') {
      when {
        beforeAgent true
        expression { !reusesImage() }
      }
      agent {
        kubernetes {
          yaml """
apiVersion: v1
kind: Pod
spec:
  automountServiceAccountToken: false
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    runAsGroup: 1000
    fsGroup: 1000
    seccompProfile: { type: RuntimeDefault }
  volumes:
    # In memory (tmpfs), not on the node's disk: npm installs about 10,000 files here, and every VM's disk is
    # the one HDD that etcd writes to as well. On disk, this stage pushed control-plane IO wait from about 18%
    # to 46% (build #27, 2026-12-20). What is written here counts against the writing container's memory limit.
    - name: tmp
      emptyDir: { medium: Memory, sizeLimit: 1536Mi }
  containers:
    - name: jnlp
      image: ${jnlpImage()}
      resources:
        requests: { cpu: 100m, memory: 256Mi }
        limits: { cpu: 500m, memory: 512Mi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
    - name: python
      image: docker.io/library/python:3.13-slim@sha256:168d3a5d10f2152f8e8d77b6843ac82c22a846cfefeef7afdf9aa630404e82a7
      command: ["sleep"]
      args: ["3600"]
      env:
        - { name: HOME, value: /tmp }
        - { name: PATH, value: "/tmp/.local/bin:/usr/local/bin:/usr/bin:/bin" }
        - { name: PYTHONDONTWRITEBYTECODE, value: "1" }
        - { name: PIP_DISABLE_PIP_VERSION_CHECK, value: "1" }
      resources:
        requests: { cpu: 100m, memory: 128Mi }
        limits: { cpu: 500m, memory: 512Mi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
        readOnlyRootFilesystem: true
      volumeMounts:
        - { name: tmp, mountPath: /tmp }
    - name: node
      image: docker.io/library/node:26.7.0-bookworm-slim@sha256:ee507d1bb1ba6902cbe0fe1e618610146dbb1b350708cbf41f7a300f1ec7396e
      command: ["sleep"]
      args: ["3600"]
      env:
        - { name: HOME, value: /tmp }
        - { name: NPM_CONFIG_CACHE, value: /tmp/npm-cache }
      # 512Mi for node itself, as before, plus what npm keeps in /tmp: node_modules (about 250 MB) and its cache.
      resources:
        requests: { cpu: 100m, memory: 1Gi }
        limits: { cpu: 500m, memory: 2Gi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
        readOnlyRootFilesystem: true
      volumeMounts:
        - { name: tmp, mountPath: /tmp }
"""
        }
      }
      steps {
        sh 'git log -1 --format="%h %an: %s"'
        container('node') {
          // The frontend is checked in a copy under /tmp, which is in memory (see the pod above), so node_modules
          // and npm's cache never reach a disk. Only the built bundle comes back to the workspace: the Python tests
          // serve it. Vite writes it to ../app/static/ui, which from /tmp/web is /tmp/app/static/ui.
          sh '''
            rm -rf /tmp/web /tmp/app
            cp -R web /tmp/web
            (
              cd /tmp/web
              npm ci
              npm test
              npm run build
            )
            rm -rf app/static/ui
            cp -R /tmp/app/static/ui app/static/ui
          '''
        }
        container('python') {
          script {
            // The test tool is installed with `--require-hashes` like the runtime dependency in the image.
            // xmlrunner writes JUnit XML for the build page; coverage xml is for the SonarQube stage that comes
            // later. Return the test status instead of failing here, so the JUnit report is published even when a
            // test fails. The coverage reports still run after a failure.
            def testStatus = sh(returnStatus: true, script: '''
              python --version
              python scripts/validate_version.py
              pip install --user --require-hashes -r requirements-dev.txt
              set +e
              python -m coverage run --branch --source=app -m xmlrunner discover -s tests -t . -v --output-file test-results.xml
              rc=$?
              set -e
              python -m coverage report || true
              python -m coverage xml || true
              exit $rc
            ''')
            junit 'test-results.xml'
            if (testStatus != 0) {
              error('Unit tests failed; see test-results.xml.')
            }
          }
        }
        archiveArtifacts artifacts: 'coverage.xml', allowEmptyArchive: false
        // The SonarQube stage runs in another pod and needs this file.
        stash name: 'coverage', includes: 'coverage.xml', allowEmpty: false
      }
    }

    stage('SAST | Static code analysis (SonarQube)') {
      when {
        beforeAgent true
        expression { !reusesImage() }
      }
      agent {
        kubernetes {
          yaml """
apiVersion: v1
kind: Pod
spec:
  automountServiceAccountToken: false
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    runAsGroup: 1000
    fsGroup: 1000
    seccompProfile: { type: RuntimeDefault }
  volumes:
    - name: tmp
      emptyDir: {}
  containers:
    - name: jnlp
      image: ${jnlpImage()}
      resources:
        requests: { cpu: 100m, memory: 256Mi }
        limits: { cpu: 500m, memory: 512Mi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
    - name: sonar
      image: docker.io/sonarsource/sonar-scanner-cli:12.5.0.4351_8.5.0@sha256:8bb84373f00346f9a579adb7ccb2999f8cd050ab7167fa9ae08a16069de03c84
      command: ["sleep"]
      args: ["3600"]
      env:
        - { name: HOME, value: /tmp }
        - { name: SONAR_USER_HOME, value: /tmp/.sonar }
        - { name: SONAR_SCANNER_JAVA_OPTS, value: "-Xmx1g" }
        # The scanner reads SONAR_TOKEN itself. The Secret is sealed for `ci` by mnmsw-k8s scripts/seal-jenkins-credentials.sh.
        - name: SONAR_TOKEN
          valueFrom:
            secretKeyRef: { name: jenkins-credentials, key: sonarqube-token }
      resources:
        requests: { cpu: 250m, memory: 768Mi }
        limits: { cpu: "1", memory: 2Gi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
        readOnlyRootFilesystem: true
      volumeMounts:
        - { name: tmp, mountPath: /tmp }
"""
        }
      }
      steps {
        echo 'SAST: SonarQube analyzes the service using the Jenkins global installation (server address), the token from Secret jenkins-credentials and the unit-test coverage report.'
        // The coverage report the Test stage wrote (a different pod, so it was stashed there).
        unstash 'coverage'
        container('sonar') {
          withSonarQubeEnv('SonarQube') {
            sh 'sonar-scanner -Dsonar.projectBaseDir="$PWD"'
          }
        }
      }
    }

    stage('Build and push image (Kaniko)') {
      when {
        beforeAgent true
        expression { reaches('build') && !reusesImage() }
      }
      agent {
        kubernetes {
          yaml """
apiVersion: v1
kind: Pod
spec:
  automountServiceAccountToken: false
  securityContext:
    fsGroup: 1000
    seccompProfile: { type: RuntimeDefault }
  volumes:
    - name: lab-ca
      configMap:
        name: lab-ca
    - name: registry-push
      secret:
        secretName: registry-push
        optional: true
        defaultMode: 0440
  containers:
    - name: jnlp
      image: ${jnlpImage()}
      resources:
        requests: { cpu: 100m, memory: 256Mi }
        limits: { cpu: 500m, memory: 512Mi }
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000
        runAsGroup: 1000
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
    - name: kaniko
      image: ghcr.io/osscontainertools/kaniko:v1.29.3-debug@sha256:b9229ece04c20943b9e18b01d7d9872ad65dcc633681a5109022f65b545c02a9
      command: ["/busybox/cat"]
      tty: true
      resources:
        requests: { cpu: 250m, memory: 512Mi }
        limits: { cpu: "1", memory: 2Gi }
      securityContext:
        allowPrivilegeEscalation: false
      volumeMounts:
        - { name: lab-ca, mountPath: /etc/lab-ca/ca.crt, subPath: ca.crt, readOnly: true }
        - { name: registry-push, mountPath: /kaniko/.docker, readOnly: true }
"""
        }
      }
      steps {
        script {
          env.GIT_SHA = sh(returnStdout: true, script: 'git rev-parse HEAD').trim()
          env.RELEASE_VERSION = readFile('VERSION').trim()
          // The tag starts with the SemVer from VERSION, then says which commit and which run made the image:
          // <VERSION>-<12 hex>-<build number>, for example 0.1.0-c854ab69546e-11. That is still valid SemVer (a
          // pre-release of VERSION, so it sorts below the release itself) and it is unique: a rerun of the same commit
          // gets a new tag, so it also works when the Nexus repository does not allow redeploying a tag. A Docker tag
          // cannot hold the `+` of SemVer build metadata, so a `+` in VERSION becomes `_`. The delivery job and the
          // promotion scripts take [A-Za-z0-9._-], at most 64 characters.
          env.IMAGE_TAG = "${env.RELEASE_VERSION.replace('+', '_')}-${env.GIT_SHA.take(12)}-${env.BUILD_NUMBER}"
          if (!(env.IMAGE_TAG ==~ '[A-Za-z0-9._-]{1,64}')) {
            error("The image tag ${env.IMAGE_TAG} is longer than 64 characters or holds a character a tag cannot: shorten VERSION.")
          }
          currentBuild.displayName = "#${env.BUILD_NUMBER} ${env.IMAGE_TAG}"
          env.IMAGE_REF = ''
        }
        container('kaniko') {
          script {
            // The credential is the Secret `registry-push`, a Docker config.json mounted as a file. A local-only
            // build is allowed only when UP_TO stops before the scan stage.
            if (sh(returnStatus: true, script: 'test -r /kaniko/.docker/config.json') == 0) {
              sh '''
                /kaniko/executor \
                  --context "dir://$PWD" --dockerfile Dockerfile \
                  --build-arg APP_VERSION="$IMAGE_TAG" \
                  --build-arg APP_RELEASE_VERSION="$RELEASE_VERSION" \
                  --label org.opencontainers.image.revision="$GIT_SHA" \
                  --registry-certificate "$REGISTRY=/etc/lab-ca/ca.crt" \
                  --destination "$REGISTRY/$IMAGE_NAME:$IMAGE_TAG" \
                  --digest-file "$PWD/image.digest"
                chmod 0644 "$PWD/image.digest"
              '''
              // Later stages use the DIGEST, not the tag: a tag can be moved, a digest cannot.
              env.IMAGE_REF = "${env.REGISTRY}/${env.IMAGE_NAME}@" + readFile('image.digest').trim()
              echo "Pushed ${env.IMAGE_REF} (tag ${env.IMAGE_TAG})"
            } else if (reaches('scan')) {
              error('REFUSED: no Secret ci/registry-push; image scanning, signing, and delivery require a pushed image. See scripts/seal-registry-push.sh in mnmsw-k8s.')
            } else {
              echo 'NOT PUSHED: no Secret ci/registry-push (see scripts/seal-registry-push.sh in mnmsw-k8s). Building locally only because UP_TO stops before scan.'
              sh '''
                /kaniko/executor \
                  --context "dir://$PWD" --dockerfile Dockerfile \
                  --build-arg APP_VERSION="$IMAGE_TAG" \
                  --build-arg APP_RELEASE_VERSION="$RELEASE_VERSION" \
                  --label org.opencontainers.image.revision="$GIT_SHA" \
                  --destination "$REGISTRY/$IMAGE_NAME:$IMAGE_TAG" \
                  --no-push
              '''
            }
          }
        }
        script {
          if (env.IMAGE_REF) {
            writeFile file: 'image-ref.txt', text: "${env.IMAGE_REF}\n"
            writeFile file: 'image-tag.txt', text: "${env.IMAGE_TAG}\n"
            archiveArtifacts artifacts: 'image-ref.txt,image-tag.txt', fingerprint: true
            echo 'Artifact coordinates archived. Only a recovery run needs them (IMAGE_REF, IMAGE_TAG); it reuses this image without rebuilding.'
          }
        }
      }
    }

    stage('Container SCA and SBOM (Trivy)') {
      when {
        beforeAgent true
        expression { reaches('scan') }
      }
      agent {
        kubernetes {
          yaml """
apiVersion: v1
kind: Pod
spec:
  automountServiceAccountToken: false
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    runAsGroup: 1000
    fsGroup: 1000
    seccompProfile: { type: RuntimeDefault }
  volumes:
    # In memory: Trivy's client cache (the misconfiguration checks, a few MB) and its temporary files. The
    # vulnerability database is not here at all: it lives on the in-cluster Trivy server (mnmsw-k8s,
    # platform/trivy-server), in memory too, because every VM's disk is the HDD that etcd uses.
    - name: tmp
      emptyDir: { medium: Memory, sizeLimit: 1Gi }
    - name: lab-ca
      configMap:
        name: lab-ca
    - name: registry-push
      secret:
        secretName: registry-push
        optional: true
        defaultMode: 0440
  containers:
    - name: jnlp
      image: ${jnlpImage()}
      resources:
        requests: { cpu: 100m, memory: 256Mi }
        limits: { cpu: 500m, memory: 512Mi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
    - name: trivy
      image: ghcr.io/aquasecurity/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
      command: ["sleep"]
      args: ["3600"]
      env:
        - { name: HOME, value: /tmp }
        - { name: TRIVY_CACHE_DIR, value: /tmp/trivy-cache }
        # Client/server mode: the scans ask this server which packages are vulnerable. Its token is the server's own
        # copy, sealed for `ci` by mnmsw-k8s scripts/seal-trivy-server-token.sh; Trivy reads TRIVY_TOKEN itself.
        - { name: TRIVY_SERVER, value: "http://trivy-server.trivy-system.svc:4954" }
        - name: TRIVY_TOKEN
          valueFrom:
            secretKeyRef: { name: trivy-server-token, key: token }
        # Where Trivy finds the registry login (config.json), and the lab CA next to the system CAs: the image is read
        # from registry.lab.internal.
        - { name: DOCKER_CONFIG, value: /run/registry-push }
        - { name: SSL_CERT_DIR, value: /etc/lab-ca }
      resources:
        requests: { cpu: 250m, memory: 512Mi }
        limits: { cpu: "1", memory: 2Gi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
        readOnlyRootFilesystem: true
      volumeMounts:
        - { name: tmp, mountPath: /tmp }
        - { name: lab-ca, mountPath: /etc/lab-ca/ca.crt, subPath: ca.crt, readOnly: true }
        - { name: registry-push, mountPath: /run/registry-push, readOnly: true }
"""
        }
      }
      steps {
        echo 'Container SCA: Trivy checks the pushed image for HIGH/CRITICAL vulnerabilities and creates a CycloneDX SBOM for signing.'
        script {
          if (!env.IMAGE_REF) {
            error('REFUSED: image scan requested but the build did not produce a pushed image digest.')
          }
        }
        container('trivy') {
          // The image is read straight from the registry (--image-src remote: there is no container runtime here).
          // First the vulnerability report, then the SBOM (CycloneDX) of the same image, which Cosign attests next.
          sh '''
            trivy --version
            sh scripts/trivy-db-check.sh
            trivy image --no-progress --server "$TRIVY_SERVER" --image-src remote \
              --severity HIGH,CRITICAL \
              --ignorefile .trivyignore.yaml \
              --exit-code "$TRIVY_EXIT_CODE" \
              "$IMAGE_REF"
            trivy image --no-progress --server "$TRIVY_SERVER" --image-src remote \
              --format cyclonedx --output sbom.cdx.json \
              "$IMAGE_REF"
          '''
        }
        archiveArtifacts artifacts: 'sbom.cdx.json'
        stash name: 'sbom', includes: 'sbom.cdx.json'
      }
    }

    stage('Sign image and attest the SBOM (Cosign)') {
      when {
        beforeAgent true
        expression { reaches('sign') }
      }
      agent {
        kubernetes {
          yaml """
apiVersion: v1
kind: Pod
spec:
  automountServiceAccountToken: false
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    runAsGroup: 1000
    fsGroup: 1000
    seccompProfile: { type: RuntimeDefault }
  volumes:
    - name: tmp
      emptyDir: {}
    - name: lab-ca
      configMap:
        name: lab-ca
    - name: registry-push
      secret:
        secretName: registry-push
        optional: true
        defaultMode: 0440
    - name: cosign-key
      secret:
        secretName: cosign-key
        optional: true
        defaultMode: 0440
  containers:
    - name: jnlp
      image: ${jnlpImage()}
      resources:
        requests: { cpu: 100m, memory: 256Mi }
        limits: { cpu: 500m, memory: 512Mi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
    - name: cosign
      # Stable Cosign is bundled in the pinned CI tools image, which provides the shell Jenkins needs for this container.
      image: ghcr.io/iam-sebastien/mnmsw-api-spec-ci-tools:1.34.13-8c42e59871b9
      command: ["sleep"]
      args: ["3600"]
      env:
        - { name: HOME, value: /tmp }
        - { name: DOCKER_CONFIG, value: /run/registry-push }
        - { name: SSL_CERT_DIR, value: /etc/lab-ca }
      resources:
        requests: { cpu: 50m, memory: 64Mi }
        limits: { cpu: 250m, memory: 256Mi }
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
        readOnlyRootFilesystem: true
      volumeMounts:
        - { name: tmp, mountPath: /tmp }
        - { name: lab-ca, mountPath: /etc/lab-ca/ca.crt, subPath: ca.crt, readOnly: true }
        - { name: registry-push, mountPath: /run/registry-push, readOnly: true }
        - { name: cosign-key, mountPath: /run/cosign-key, readOnly: true }
"""
        }
      }
      steps {
        unstash 'sbom'
        container('cosign') {
          script {
            // The key is the Secret `cosign-key` (scripts/seal-cosign-key.sh in mnmsw-k8s). Jenkins runs a script with
            // `sh -xe`, and the shell's trace would print the key's password, so the script turns the trace off while it
            // reads the password. The CI tools image provides the shell and stable Cosign binary used by this container.
            if (!env.IMAGE_REF) {
              error('REFUSED: signing requested but this run has no pushed image digest.')
            } else if (params.IMAGE_REF?.trim() && params.UP_TO == 'deliver') {
              // A recovery delivery reuses a digest that is already signed (by the run that built it, or by a recovery
              // UP_TO=sign run). It verifies the signature and the attestation, and never signs or rebuilds again.
              sh '''
                test -r /run/cosign-key/cosign.pub || { echo "REFUSED: no public key for existing artifact verification."; exit 1; }
                cosign verify --key /run/cosign-key/cosign.pub --insecure-ignore-tlog=true "$IMAGE_REF"
                cosign verify-attestation --key /run/cosign-key/cosign.pub --type cyclonedx --insecure-ignore-tlog=true "$IMAGE_REF" > /dev/null
                echo "REUSED and verified: $IMAGE_REF"
              '''
            } else if (sh(returnStatus: true, script: 'test -r /run/cosign-key/cosign.key && test -r /run/cosign-key/cosign.password && test -r /run/cosign-key/cosign.pub') == 0) {
              sh '''
                set +x
                # `read` is built into the shell (the image may have no `cat`). The second test keeps a password file
                # without a final newline from counting as a failure under -e.
                IFS= read -r COSIGN_PASSWORD < /run/cosign-key/cosign.password || [ -n "$COSIGN_PASSWORD" ]
                export COSIGN_PASSWORD
                set -x
                # Key-based signing without any Sigstore service: no signing config, no transparency log, the old
                # signature format (see the header). All three flags are deprecated and still work in v3.
                OFFLINE="--use-signing-config=false --tlog-upload=false --new-bundle-format=false"
                cosign version
                cosign sign --yes --key /run/cosign-key/cosign.key $OFFLINE "$IMAGE_REF"
                cosign attest --yes --key /run/cosign-key/cosign.key --type cyclonedx --predicate sbom.cdx.json $OFFLINE "$IMAGE_REF"
                # Prove what was just stored: both checks use only the PUBLIC key.
                cosign verify --key /run/cosign-key/cosign.pub --insecure-ignore-tlog=true "$IMAGE_REF"
                cosign verify-attestation --key /run/cosign-key/cosign.pub --type cyclonedx --insecure-ignore-tlog=true "$IMAGE_REF" > /dev/null
                echo "SIGNED and verified: $IMAGE_REF"
              '''
            } else {
              error('REFUSED: no complete Secret ci/cosign-key; the image cannot be signed and verified. See scripts/seal-cosign-key.sh in mnmsw-k8s.')
            }
          }
        }
      }
    }

    // Starts the delivery job and does NOT wait for it: that job spends hours waiting for people (two pull requests),
    // and this one should not hold an executor for it. The delivery job checks the signature itself, so an image
    // this run did not sign is refused here as well.
    stage('Hand over to delivery') {
      when { expression { reaches('deliver') } }
      steps {
        script {
          if (!env.IMAGE_REF) {
            error('REFUSED: delivery requested but the build did not produce a pushed image digest.')
          }
          // The delivery job's own default is dev, so without UP_TO here a delivery started by this run would stop after
          // dev and never reach staging or the ZAP scan.
          def deliverUpTo = params.DELIVER_UP_TO ?: 'qa'
          // A run started by a GitHub push goes to dev only, whatever DELIVER_UP_TO says (a webhook cannot choose it): the dev
          // promotion merges itself, and staging is a person's decision, made later for the image they pick (start
          // mnmsw-api-spec-deliver with that image and UP_TO=qa). It also keeps a delivery from waiting hours on a staging
          // pull request for every push.
          if (currentBuild.getBuildCauses('com.cloudbees.jenkins.GitHubPushCause')) {
            echo "Started by a GitHub push: delivering to dev only (DELIVER_UP_TO was ${deliverUpTo}). Staging is promoted by a person."
            deliverUpTo = 'dev'
          }
          // An old job definition may still offer `prod`, which this chain no longer has: production is promoted by the job
          // mnmsw-api-spec-release, after the QA sign-off. Go as far as this chain goes instead of failing after the build.
          if (deliverUpTo == 'prod') {
            echo 'DELIVER_UP_TO=prod no longer exists: production is promoted by mnmsw-api-spec-release after the QA sign-off. Delivering up to qa.'
            deliverUpTo = 'qa'
          }
          build job: 'mnmsw-api-spec-deliver', wait: false, parameters: [
            string(name: 'IMAGE_REF', value: env.IMAGE_REF),
            string(name: 'IMAGE_TAG', value: env.IMAGE_TAG),
            string(name: 'UP_TO', value: deliverUpTo),
            string(name: 'UPSTREAM_BUILD_URL', value: env.BUILD_URL),
          ]
          echo "Delivery started up to ${deliverUpTo}. Production is promoted later by mnmsw-api-spec-release, after the QA sign-off in mnmsw-api-spec-signoff."
          slackNotify('warning', "HANDED OFF: ${env.JOB_NAME} #${env.BUILD_NUMBER} started mnmsw-api-spec-deliver for ${env.IMAGE_TAG} (up to ${deliverUpTo}). Delivery success or failure is reported by that job, not this one. (<${env.BUILD_URL}|Open>)")
        }
      }
    }
  }

  post {
    success {
      // A successful build that only handed the image to the delivery job is NOT a successful delivery. Say so in the
      // same message, so nobody reads "SUCCESS" as "deployed".
      // script { } is required: a declarative post block takes steps only, and a bare `def` there is a compile error
      // ("Expected a step") that fails every run before its first stage.
      script {
        def handoff = reaches('deliver')
        slackNotify('good', handoff
          ? "SUCCESS: ${env.JOB_NAME} #${env.BUILD_NUMBER} handed ${env.IMAGE_TAG} to mnmsw-api-spec-deliver. The delivery result is reported there. (<${env.BUILD_URL}|Open>)"
          : "SUCCESS: ${env.JOB_NAME} #${env.BUILD_NUMBER} (<${env.BUILD_URL}|Open>)")
      }
    }
    failure {
      slackNotify('danger', "FAILURE: ${env.JOB_NAME} #${env.BUILD_NUMBER} (<${env.BUILD_URL}|Open>)")
    }
    aborted {
      slackNotify('warning', "ABORTED: ${env.JOB_NAME} #${env.BUILD_NUMBER} (<${env.BUILD_URL}|Open>)")
    }
    unstable {
      slackNotify('warning', "UNSTABLE: ${env.JOB_NAME} #${env.BUILD_NUMBER} (<${env.BUILD_URL}|Open>)")
    }
  }
}
