# PowerShell deployment script with data sync
$ErrorActionPreference = "Stop"

# Load environment variables from .env.local if exists
$envFile = ".env.local"
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
            $name = $matches[1].Trim()
            $value = $matches[2].Trim().Trim("'`"")
            Set-Item -Path "env:$name" -Value $value -ErrorAction SilentlyContinue
        }
    }
}

# Function to purge Cloudflare cache
function Purge-CloudflareCache {
    $zoneId = $env:CF_CACHE_ZONE_ID
    $apiToken = $env:CF_CACHE_TOKEN
    
    if ($zoneId -and $apiToken) {
        Write-Host "Purging Cloudflare cache..." -ForegroundColor Cyan
        try {
            $headers = @{
                "Authorization" = "Bearer $apiToken"
                "Content-Type" = "application/json"
            }
            $body = '{"purge_everything":true}'
            $uri = "https://api.cloudflare.com/client/v4/zones/$zoneId/purge_cache"
            
            Invoke-RestMethod -Uri $uri -Method POST -Headers $headers -Body $body | Out-Null
            Write-Host "Cache purged successfully" -ForegroundColor Green
        }
        catch {
            Write-Host "Warning: Cache purge failed - $_" -ForegroundColor Yellow
        }
    }
    else {
        Write-Host "Cache purge skipped (CF_CACHE_ZONE_ID or CF_CACHE_TOKEN not set)" -ForegroundColor Yellow
        Write-Host "  To enable auto cache purge, add to .env.local:" -ForegroundColor Gray
        Write-Host '  CF_CACHE_ZONE_ID=your-zone-id' -ForegroundColor Gray
        Write-Host '  CF_CACHE_TOKEN=your-api-token' -ForegroundColor Gray
    }
}

Write-Host "Building application..." -ForegroundColor Cyan
bun run build

Write-Host "Exporting development data..." -ForegroundColor Cyan
wrangler d1 export ngesti-dharma --local --output migrations/temp-export.sql

Write-Host "Extracting articles and gallery data..." -ForegroundColor Cyan
$content = Get-Content migrations/temp-export.sql | Select-String -Pattern "INSERT INTO (articles|gallery_images)"

if ($content)
{
    $content | Out-File migrations/sync-dev-data.sql -Encoding UTF8
    Write-Host "Found data to sync" -ForegroundColor Green
    
    Write-Host "Uploading to production..." -ForegroundColor Cyan
    wrangler versions upload --env=""
    
    Write-Host "Syncing data to production database..." -ForegroundColor Cyan
    wrangler d1 execute ngesti-dharma --file migrations/sync-dev-data.sql --remote
    
    Write-Host "Deploying to production..." -ForegroundColor Cyan
    $versionsJson = wrangler versions list --json --env="" | Out-String
    $versions = $versionsJson | ConvertFrom-Json
    $latestVersion = $versions | Sort-Object { [DateTime]$_.metadata.created_on } -Descending | Select-Object -First 1
    $versionId = $latestVersion.id
    Write-Host "Deploying version: $versionId" -ForegroundColor Yellow
    wrangler versions deploy "$versionId@100" --yes --env=""
    
    # Purge cache after deployment
    Purge-CloudflareCache
    
    Write-Host ""
    Write-Host "Deployment complete!" -ForegroundColor Green
    Write-Host "Data synced: Articles and Gallery images" -ForegroundColor Green
}
else
{
    Write-Host "No new data to sync" -ForegroundColor Yellow
    Write-Host "Uploading to production..." -ForegroundColor Cyan
    wrangler versions upload --env=""
    
    Write-Host "Deploying to production..." -ForegroundColor Cyan
    $versionsJson = wrangler versions list --json --env="" | Out-String
    $versions = $versionsJson | ConvertFrom-Json
    $latestVersion = $versions | Sort-Object { [DateTime]$_.metadata.created_on } -Descending | Select-Object -First 1
    $versionId = $latestVersion.id
    Write-Host "Deploying version: $versionId" -ForegroundColor Yellow
    wrangler versions deploy "$versionId@100" --yes --env=""
    
    # Purge cache after deployment
    Purge-CloudflareCache
    
    Write-Host ""
    Write-Host "Deployment complete!" -ForegroundColor Green
    Write-Host "Only code was deployed (no data to sync)" -ForegroundColor Yellow
}

# Cleanup
if (Test-Path migrations/temp-export.sql)
{
    Remove-Item migrations/temp-export.sql
}
