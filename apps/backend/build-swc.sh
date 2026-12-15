#!/bin/sh
set -e

echo "Building with SWC (no type checking)..."

# Clean dist directory
rm -rf dist

# Run swc
npx swc src -d dist --config-file .swcrc --copy-files

# Copy prisma schema to dist/prisma
mkdir -p dist/prisma
cp -r ../../prisma/* dist/prisma/

# Copy package.json for runtime dependencies
cp package.json dist/

# Copy node_modules from current directory
cp -r node_modules dist/

# Debug: check if compression module exists
echo "Checking compression module..."
ls -la dist/node_modules/compression 2>/dev/null || echo "compression NOT FOUND"

echo "Build completed with SWC!"
ls -la dist/
