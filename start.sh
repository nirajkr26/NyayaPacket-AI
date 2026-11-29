#!/usr/bin/env bash
set -euo pipefail

run_sudo() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif command -v sudo >/dev/null 2>&1; then
    sudo "$@"
  else
    echo "❌ Root privileges (sudo) are required to install Docker."
    exit 1
  fi
}

# 1. Install Docker Engine if not available
if ! command -v docker >/dev/null 2>&1; then
  echo "📦 Docker not found. Installing Docker Engine & Compose plugin..."
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL https://get.docker.com | run_sudo sh
  elif command -v wget >/dev/null 2>&1; then
    wget -qO- https://get.docker.com | run_sudo sh
  else
    echo "❌ Neither curl nor wget is installed. Please install curl first."
    exit 1
  fi

  if command -v systemctl >/dev/null 2>&1; then
    run_sudo systemctl enable --now docker || true
  fi

  if [ "$(id -u)" -ne 0 ] && getent group docker >/dev/null 2>&1; then
    run_sudo usermod -aG docker "$USER" || true
  fi
fi

# 2. Ensure Docker daemon is running
if command -v systemctl >/dev/null 2>&1 && ! run_sudo systemctl is-active --quiet docker; then
  echo "🔄 Starting Docker daemon..."
  run_sudo systemctl start docker
fi

# 3. Determine whether sudo is needed for docker socket access
DOCKER_CMD="docker"
if ! docker info >/dev/null 2>&1; then
  DOCKER_CMD="sudo docker"
fi

# 4. Install Docker Compose v2 plugin if missing
if ! $DOCKER_CMD compose version >/dev/null 2>&1; then
  echo "📦 Docker Compose v2 plugin not found. Installing docker-compose-plugin..."
  if command -v apt-get >/dev/null 2>&1; then
    run_sudo apt-get update -y
    run_sudo apt-get install -y docker-compose-plugin
  elif command -v dnf >/dev/null 2>&1; then
    run_sudo dnf install -y docker-compose-plugin
  elif command -v yum >/dev/null 2>&1; then
    run_sudo yum install -y docker-compose-plugin
  else
    echo "❌ Could not install docker-compose-plugin automatically. Please install Docker Compose v2."
    exit 1
  fi
fi

# 5. Ensure server/.env exists
if [ ! -f "server/.env" ]; then
  if [ -f "server/.env.example" ]; then
    cp server/.env.example server/.env
    echo "⚠️  Created server/.env from server/.env.example."
    echo "   Please fill in your Neon, Upstash, S3, Gemini, and Deepgram credentials in server/.env, then re-run ./start.sh."
    exit 1
  else
    echo "❌ server/.env is missing. Please create server/.env before running ./start.sh."
    exit 1
  fi
fi

echo "🚀 Starting NyayaPacket AI stack (API Server, BullMQ Worker, React Client)..."
$DOCKER_CMD compose up --build -d

echo ""
echo "✅ NyayaPacket AI is starting up!"
echo "   • Web App (Client):   http://localhost:3000"
echo "   • API Health:         http://localhost:5000/health"
echo ""
echo "📋 To stream logs:   $DOCKER_CMD compose logs -f"
echo "🛑 To stop stack:    $DOCKER_CMD compose down"
