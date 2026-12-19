pipeline {
    agent any
    options {
        disableConcurrentBuilds()
        timeout(time: 10, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }
    stages {
        stage('Install locked dependencies') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'npm ci --no-fund --no-audit'
                    } else {
                        bat 'npm.cmd ci --no-fund --no-audit'
                    }
                }
            }
        }
        stage('Check rehearsal and browser audio') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'npm run check'
                    } else {
                        bat 'npm.cmd run check'
                    }
                }
            }
        }
        stage('Package static site and local launcher') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'node scripts/package.mjs'
                    } else {
                        bat 'node scripts/package.mjs'
                    }
                }
                archiveArtifacts artifacts: 'release/Douczki.zip', fingerprint: true
            }
        }
    }
}
