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
        stage('Check rehearsal and build portable distributions') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'npm run release:portable'
                    } else {
                        bat 'npm.cmd run release:portable'
                    }
                }
            }
        }
        stage('Archive portable distributions') {
            steps {
                archiveArtifacts artifacts: 'release/Douczki.zip,release/Douczki.html,release/Douczki-macOS.zip', fingerprint: true
            }
        }
    }
}
