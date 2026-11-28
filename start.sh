#!/usr/bin/env bash
set -euo pipefail

echo "🚀 Starting NyayaPacket AI full stack (Postgres, Redis, MinIO, API, Worker, Client)..."
docker compose up --build -d

echo ""
echo "✅ NyayaPacket AI is starting up!"
echo "   • Web App (Client):   http://localhost:3000"
echo "   • API Health:         http://localhost:5000/health"
echo "   • MinIO S3 Console:   http://localhost:9001  (minioadmin / minioadminpassword)"
echo ""
echo "📋 To stream logs:   docker compose logs -f"
echo "🛑 To stop stack:    docker compose down"
