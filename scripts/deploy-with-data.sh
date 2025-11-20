#!/bin/bash
set -e

echo "🔨 Building application..."
bun run build

echo "📊 Exporting development data..."
wrangler d1 export ngesti-dharma --local --output migrations/temp-export.sql

echo "🔍 Extracting articles and gallery data..."
# Filter only INSERT statements for articles and gallery_images
grep -E "INSERT INTO (articles|gallery_images)" migrations/temp-export.sql > migrations/sync-dev-data.sql || true

# Check if we have data to sync
if [ -s migrations/sync-dev-data.sql ]; then
  echo "✅ Found data to sync"
  
  echo "☁️  Uploading to production..."
  wrangler versions upload
  
  echo "🗄️  Syncing data to production database..."
  wrangler d1 execute ngesti-dharma --file migrations/sync-dev-data.sql --remote
  
  echo "🚀 Deploying to production..."
  VERSION_ID=$(wrangler versions list --json | jq -r '.[0].id')
  wrangler versions deploy ${VERSION_ID}@100 --yes
  
  echo ""
  echo "✅ Deployment complete!"
  echo "🌐 Data synced: Articles and Gallery images"
  echo "🔗 Check your production site to verify"
else
  echo "⚠️  No new data to sync (articles/gallery_images tables empty)"
  echo "☁️  Uploading to production..."
  wrangler versions upload
  
  echo "🚀 Deploying to production..."
  VERSION_ID=$(wrangler versions list --json | jq -r '.[0].id')
  wrangler versions deploy ${VERSION_ID}@100 --yes
  
  echo ""
  echo "✅ Deployment complete!"
  echo "ℹ️  Only code was deployed (no data to sync)"
fi

# Cleanup temp file
rm -f migrations/temp-export.sql
