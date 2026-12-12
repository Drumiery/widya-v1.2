#!/bin/bash
# Docker entrypoint script for database initialization

set -e

echo "🔧 Waiting for PostgreSQL to be ready..."

until pg_isready -h postgres -U postgres; do
  echo "⏳ PostgreSQL not ready yet, waiting..."
  sleep 2
done

echo "✅ PostgreSQL is ready!"

# Run Prisma migrations
echo "🔄 Running Prisma migrations..."
cd /app
npx prisma migrate deploy

# Seed database if SEED_DEMO_DATA is true
if [ "$SEED_DEMO_DATA" = "true" ]; then
  echo "🌱 Seeding demo data..."
  npx ts-node --transpile-only prisma/seed.ts
fi

echo "✅ Database initialization complete!"