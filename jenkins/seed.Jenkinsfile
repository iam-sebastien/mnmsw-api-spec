pipeline {
  agent { label 'jenkins-jenkins-agent' }

  options {
    timeout(time: 10, unit: 'MINUTES')
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '10'))
  }

  stages {
    stage('Checkout') {
      steps { checkout scm }
    }
    stage('Update Jenkins jobs') {
      steps {
        jobDsl targets: 'jenkins/jobs.groovy',
          sandbox: true,
          removedJobAction: 'DISABLE'
      }
    }
  }
}
