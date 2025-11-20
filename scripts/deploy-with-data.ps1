# PowerShell deployment script with data sync
$ErrorActionPreference = "Stop"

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
    wrangler versions upload
    
    Write-Host "Syncing data to production database..." -ForegroundColor Cyan
    wrangler d1 execute ngesti-dharma --file migrations/sync-dev-data.sql --remote
    
    Write-Host "Deploying to production..." -ForegroundColor Cyan
    $versionsJson = wrangler versions list --json | Out-String
    $versions = $versionsJson | ConvertFrom-Json
    $latestVersion = $versions | Sort-Object { [DateTime]$_.metadata.created_on } -Descending | Select-Object -First 1
    $versionId = $latestVersion.id
    Write-Host "Deploying version: $versionId" -ForegroundColor Yellow
    wrangler versions deploy "$versionId@100" --yes
    
    Write-Host ""
    Write-Host "Deployment complete!" -ForegroundColor Green
    Write-Host "Data synced: Articles and Gallery images" -ForegroundColor Green
}
else
{
    Write-Host "No new data to sync" -ForegroundColor Yellow
    Write-Host "Uploading to production..." -ForegroundColor Cyan
    wrangler versions upload
    
    Write-Host "Deploying to production..." -ForegroundColor Cyan
    $versionsJson = wrangler versions list --json | Out-String
    $versions = $versionsJson | ConvertFrom-Json
    $latestVersion = $versions | Sort-Object { [DateTime]$_.metadata.created_on } -Descending | Select-Object -First 1
    $versionId = $latestVersion.id
    Write-Host "Deploying version: $versionId" -ForegroundColor Yellow
    wrangler versions deploy "$versionId@100" --yes
    
    Write-Host ""
    Write-Host "Deployment complete!" -ForegroundColor Green
    Write-Host "Only code was deployed (no data to sync)" -ForegroundColor Yellow
}

# Cleanup
if (Test-Path migrations/temp-export.sql)
{
    Remove-Item migrations/temp-export.sql
}
