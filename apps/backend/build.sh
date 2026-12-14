#!/bin/sh
set -e

echo "Building with minimal TypeScript checking..."

# Run tsc with minimal checking using tsconfig.build.json
npx tsc -p tsconfig.build.json

echo "Build completed!"
