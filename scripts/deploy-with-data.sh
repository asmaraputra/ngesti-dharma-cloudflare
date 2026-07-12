#!/bin/bash
set -e

export CI=true

# Load environment variables from .env.local if exists (strip CR for Windows CRLF)
if [ -f .env.local ]; then
  set -a
  # shellcheck disable=SC1091
  . <(sed 's/\r$//' .env.local)
  set +a
fi

# Function to purge Cloudflare cache
purge_cache() {
  if [ -n "$CF_CACHE_ZONE_ID" ] && [ -n "$CF_CACHE_TOKEN" ]; then
    echo "🧹 Purging Cloudflare cache..."
    curl -s -X POST "https://api.cloudflare.com/client/v4/zones/${CF_CACHE_ZONE_ID}/purge_cache" \
      -H "Authorization: Bearer ${CF_CACHE_TOKEN}" \
      -H "Content-Type: application/json" \
      --data '{"purge_everything":true}' > /dev/null
    echo "✅ Cache purged successfully"
  else
    echo "⚠️  Cache purge skipped (CF_CACHE_ZONE_ID or CF_CACHE_TOKEN not set)"
    echo "   To enable auto cache purge, add to .env.local:"
    echo "   CF_CACHE_ZONE_ID=your-zone-id"
    echo "   CF_CACHE_TOKEN=your-api-token"
  fi
}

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
  wrangler versions upload --env=""
  
  echo "🗄️  Syncing data to production database..."
  wrangler d1 execute ngesti-dharma --file migrations/sync-dev-data.sql --remote
  
  echo "🚀 Deploying to production..."
  VERSION_ID=$(wrangler versions list --json --env="" | jq -r '.[0].id')
  wrangler versions deploy ${VERSION_ID}@100 --yes --env=""
  
  # Purge cache after deployment
  purge_cache
  
  echo ""
  echo "✅ Deployment complete!"
  echo "🌐 Data synced: Articles and Gallery images"
  echo "🔗 Check your production site to verify"
else
  echo "⚠️  No new data to sync (articles/gallery_images tables empty)"
  echo "☁️  Uploading to production..."
  wrangler versions upload --env=""
  
  echo "🚀 Deploying to production..."
  VERSION_ID=$(wrangler versions list --json --env="" | jq -r '.[0].id')
  wrangler versions deploy ${VERSION_ID}@100 --yes --env=""
  
  # Purge cache after deployment
  purge_cache
  
  echo ""
  echo "✅ Deployment complete!"
  echo "ℹ️  Only code was deployed (no data to sync)"
fi

# Cleanup temp file
rm -f migrations/temp-export.sql
