// ══════════════════════════════════════════════════════════════════════════════
// MinifyMe — Jenkins Declarative Pipeline
// Supports Workflow 4 (Docker + Jenkins + GitHub Actions)
//       and Workflow 5 (Docker + Maven + Jenkins)
// ══════════════════════════════════════════════════════════════════════════════
pipeline {
    agent any

    // ── Parameters ────────────────────────────────────────────────────────────
    parameters {
        string(name: 'GIT_BRANCH',   defaultValue: 'main',   description: 'Branch to build')
        string(name: 'GIT_COMMIT',   defaultValue: '',        description: 'Commit SHA (optional)')
        string(name: 'TRIGGERED_BY', defaultValue: 'Jenkins', description: 'Who triggered this build')
        booleanParam(name: 'USE_MAVEN', defaultValue: true,   description: 'Use Maven for build orchestration')
        booleanParam(name: 'PUSH_IMAGES', defaultValue: true, description: 'Push Docker images to registry')
    }

    // ── Environment ───────────────────────────────────────────────────────────
    environment {
        DOCKER_HUB_CREDS  = credentials('docker-hub-credentials')
        DOCKER_IMAGE_BACK = "${DOCKER_HUB_CREDS_USR}/minifyme-backend"
        DOCKER_IMAGE_FRONT= "${DOCKER_HUB_CREDS_USR}/minifyme-frontend"
        IMAGE_TAG         = "${env.BUILD_NUMBER}-${env.GIT_COMMIT?.take(7) ?: 'latest'}"
        NODE_ENV          = 'production'
    }

    // ── Options ───────────────────────────────────────────────────────────────
    options {
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 30, unit: 'MINUTES')
        timestamps()
        ansiColor('xterm')
    }

    // ── Stages ────────────────────────────────────────────────────────────────
    stages {

        stage('Checkout') {
            steps {
                echo "Triggered by: ${params.TRIGGERED_BY}"
                checkout([
                    $class: 'GitSCM',
                    branches: [[name: "*/${params.GIT_BRANCH}"]],
                    userRemoteConfigs: [[
                        url: 'https://github.com/satyamkumar04321/link-shrinker-url-shortner.git',
                        credentialsId: 'github-credentials'
                    ]]
                ])
                script {
                    env.COMMIT_SHA = bat(script: 'git rev-parse --short HEAD', returnStdout: true).trim().readLines().last()
                    echo "Building commit: ${env.COMMIT_SHA}"
                }
            }
        }

        // ── Build via Maven (Workflow 5) ──────────────────────────────────────
        stage('Maven Build') {
            when { expression { params.USE_MAVEN == true } }
            steps {
                echo '── Maven: install deps + lint + build frontend ──'
                bat 'mvn validate compile --no-transfer-progress -B'
            }
            post {
                success { echo 'Maven build succeeded' }
                failure { echo 'Maven build failed' }
            }
        }

        // ── Build via npm directly (Workflow 4) ───────────────────────────────
        stage('NPM Build') {
            when { expression { params.USE_MAVEN == false } }
            steps {
                echo '── NPM: install + lint + build frontend ──'
                bat 'cd backend && npm ci'
                bat 'cd frontend && npm ci'
                bat 'cd frontend && npm run lint'
                bat 'cd frontend && npm run build'
            }
        }

        // ── Docker Build ──────────────────────────────────────────────────────
        stage('Docker Build') {
            parallel {
                stage('Build Backend Image') {
                    steps {
                        bat """
                            docker build ^
                              -t ${DOCKER_IMAGE_BACK}:${IMAGE_TAG} ^
                              -t ${DOCKER_IMAGE_BACK}:latest ^
                              ./backend
                        """
                    }
                }
                stage('Build Frontend Image') {
                    steps {
                        bat """
                            docker build ^
                              --build-arg VITE_BACKEND_URL=http://localhost:5000 ^
                              -t ${DOCKER_IMAGE_FRONT}:${IMAGE_TAG} ^
                              -t ${DOCKER_IMAGE_FRONT}:latest ^
                              ./frontend
                        """
                    }
                }
            }
        }

        // ── Smoke Test ────────────────────────────────────────────────────────
        stage('Smoke Test') {
            steps {
                bat 'docker compose up -d'
                sleep(time: 15, unit: 'SECONDS')
                bat 'docker compose ps'
                bat 'docker compose logs backend'
                bat 'docker compose down'
            }
        }

        // ── Push to Docker Hub ────────────────────────────────────────────────
        stage('Push Images') {
            when { expression { params.PUSH_IMAGES == true } }
            steps {
                bat "echo %DOCKER_HUB_CREDS_PSW% | docker login -u %DOCKER_HUB_CREDS_USR% --password-stdin"
                bat """
                    docker push ${DOCKER_IMAGE_BACK}:${IMAGE_TAG}
                    docker push ${DOCKER_IMAGE_BACK}:latest
                    docker push ${DOCKER_IMAGE_FRONT}:${IMAGE_TAG}
                    docker push ${DOCKER_IMAGE_FRONT}:latest
                """
            }
            post {
                always {
                    bat 'docker logout'
                }
            }
        }

        // ── Notify GitHub Actions (Workflow 4) ────────────────────────────────
        stage('Notify GitHub') {
            when { expression { params.TRIGGERED_BY == 'GitHub Actions' } }
            steps {
                script {
                    def status = currentBuild.currentResult == 'SUCCESS' ? '✅ Success' : '❌ Failed'
                    echo "Build result: ${status}"
                    echo "Images: ${DOCKER_IMAGE_BACK}:${IMAGE_TAG}"
                    // Optionally call GitHub API to update commit status
                }
            }
        }

    }

    // ── Post Actions ──────────────────────────────────────────────────────────
    post {
        always {
            bat 'docker system prune -f --filter "until=24h" || exit 0'
            cleanWs()
        }
        success {
            echo "MinifyMe Build SUCCESS - Branch: ${params.GIT_BRANCH} | Tag: ${IMAGE_TAG}"
        }
        failure {
            echo "Build FAILED - check logs above"
        }
    }
}
