# PowerShell deployment script with data sync
$ErrorActionPreference = "Stop"

$env:CI = "true"

# Invoke the project-local CLI through Node, bypassing Bun shims and stale globals.
$script:WranglerCmd = Join-Path (Get-Location) "node_modules\wrangler\bin\wrangler.js"
if (-not (Test-Path $script:WranglerCmd)) {
    Write-Host "ERROR: Project-local Wrangler not found. Run bun install first." -ForegroundColor Red
    exit 1
}

function Invoke-Wrangler {
    param(
        [Parameter(ValueFromRemainingArguments = $true)]
        [string[]]$Args
    )

    $previousErrorActionPreference = $ErrorActionPreference
    try {
        # Native stderr contains Wrangler warnings; callers decide failure from LASTEXITCODE.
        $ErrorActionPreference = "Continue"
        & node $script:WranglerCmd @Args
    }
    finally {
        $ErrorActionPreference = $previousErrorActionPreference
    }
}

Write-Host "=== Ngesti Dharma - Full Deployment (Code + Data) ===" -ForegroundColor Magenta
Write-Host ""
Write-Host "Using Wrangler: node $script:WranglerCmd" -ForegroundColor Gray
Invoke-Wrangler --version
Write-Host ""

# Load environment variables from .env.local if exists
$envFile = ".env.local"
if (Test-Path $envFile) {
    Write-Host "Loading environment variables from .env.local..." -ForegroundColor Gray
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
            $name = $matches[1].Trim()
            $value = $matches[2].Trim().Trim("'`"")
            [Environment]::SetEnvironmentVariable($name, $value, "Process")
        }
    }
}

Write-Host "[Preflight] Checking Cloudflare credentials..." -ForegroundColor Cyan
# auth token emits secret-bearing JSON and logs it unless disk logging is disabled.
$previousWriteLogs = $env:WRANGLER_WRITE_LOGS
try {
    $env:WRANGLER_WRITE_LOGS = "false"
    Invoke-Wrangler auth token --json | Out-Null
    $authExitCode = $LASTEXITCODE
} finally {
    $env:WRANGLER_WRITE_LOGS = $previousWriteLogs
}
if ($authExitCode -ne 0) {
    Write-Host "ERROR: Cloudflare credentials unavailable. Deploy stopped before build." -ForegroundColor Red
    Write-Host "Local: node node_modules/wrangler/bin/wrangler.js login" -ForegroundColor Yellow
    Write-Host "CI: set CLOUDFLARE_API_TOKEN with the required deploy permissions." -ForegroundColor Yellow
    exit 1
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

Write-Host "[Step 1/6] Building application..." -ForegroundColor Cyan
bun run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Build failed!" -ForegroundColor Red
    exit 1
}
Write-Host "Build successful!" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 2/6] Exporting development data..." -ForegroundColor Cyan
Invoke-Wrangler d1 export ngesti-dharma --local --output migrations/temp-export.sql
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Data export failed!" -ForegroundColor Red
    exit 1
}
Write-Host "Data exported successfully" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 3/6] Extracting articles and gallery data..." -ForegroundColor Cyan
# Read entire file and extract INSERT statements for articles and gallery_images
$content = Get-Content migrations/temp-export.sql -Raw
# Use single quotes for regex pattern to avoid backtick escaping issues
$articlePattern = 'INSERT INTO ["`]?articles["`]?\s+VALUES.*?;'
$galleryPattern = 'INSERT INTO ["`]?gallery_images["`]?\s+VALUES.*?;'
$articleInserts = [regex]::Matches($content, $articlePattern, [System.Text.RegularExpressions.RegexOptions]::Singleline)
$galleryInserts = [regex]::Matches($content, $galleryPattern, [System.Text.RegularExpressions.RegexOptions]::Singleline)

$hasData = ($articleInserts.Count -gt 0) -or ($galleryInserts.Count -gt 0)

if ($hasData)
{
    # Write extracted data to sync file
    $syncData = ""
    if ($articleInserts.Count -gt 0) {
        $syncData += "-- Articles data`n"
        $articleInserts | ForEach-Object { $syncData += $_.Value + "`n" }
    }
    if ($galleryInserts.Count -gt 0) {
        $syncData += "-- Gallery images data`n"
        $galleryInserts | ForEach-Object { $syncData += $_.Value + "`n" }
    }
    
    $syncData | Out-File migrations/sync-dev-data.sql -Encoding UTF8
    Write-Host "Found data to sync:" -ForegroundColor Green
    Write-Host "  - Articles: $($articleInserts.Count) INSERT statements" -ForegroundColor Gray
    Write-Host "  - Gallery: $($galleryInserts.Count) INSERT statements" -ForegroundColor Gray
    Write-Host ""
    
    Write-Host "[Step 4/6] Uploading new version to Cloudflare..." -ForegroundColor Cyan
    $uploadOutput = Invoke-Wrangler versions upload 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Upload failed!" -ForegroundColor Red
        Write-Host $uploadOutput -ForegroundColor Red
        exit 1
    }
    
    # Extract version ID from upload output
    if ($uploadOutput -match "Worker Version ID:\s*([a-f0-9\-]+)") {
        $versionId = $Matches[1]
        Write-Host "Version uploaded: $versionId" -ForegroundColor Green
    } else {
        Write-Host "ERROR: Could not extract version ID from upload output" -ForegroundColor Red
        exit 1
    }
    Write-Host ""
    
    Write-Host "[Step 5/6] Syncing data to production database..." -ForegroundColor Cyan
    Invoke-Wrangler d1 execute ngesti-dharma --file migrations/sync-dev-data.sql --remote
    if ($LASTEXITCODE -ne 0) {
        Write-Host "WARNING: Data sync had errors (this is expected if data already exists)" -ForegroundColor Yellow
        Write-Host "  To update existing content, use Admin Panel instead" -ForegroundColor Gray
    } else {
        Write-Host "Data synced successfully" -ForegroundColor Green
    }
    Write-Host ""
    
    Write-Host "[Step 6/6] Deploying version $versionId to production..." -ForegroundColor Cyan
    Invoke-Wrangler versions deploy "${versionId}@100" --yes
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Deployment failed!" -ForegroundColor Red
        exit 1
    }
    Write-Host "Deployment successful!" -ForegroundColor Green
    Write-Host ""
    
    # Purge cache after deployment
    Purge-CloudflareCache
    
    Write-Host ""
    Write-Host "=====================================" -ForegroundColor Magenta
    Write-Host "Deployment complete!" -ForegroundColor Green
    Write-Host "  - Code deployed: Version $versionId" -ForegroundColor Gray
    Write-Host "  - Data synced: $($articleInserts.Count + $galleryInserts.Count) records" -ForegroundColor Gray
    Write-Host "  - Live at: https://ngestidharma.web.id" -ForegroundColor Cyan
    Write-Host "=====================================" -ForegroundColor Magenta
}
else
{
    Write-Host "No new data to sync (using code-only deploy)" -ForegroundColor Yellow
    Write-Host ""
    
    Write-Host "[Step 4/5] Uploading new version to Cloudflare..." -ForegroundColor Cyan
    $uploadOutput = Invoke-Wrangler versions upload 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Upload failed!" -ForegroundColor Red
        Write-Host $uploadOutput -ForegroundColor Red
        exit 1
    }
    
    # Extract version ID from upload output
    if ($uploadOutput -match "Worker Version ID:\s*([a-f0-9\-]+)") {
        $versionId = $Matches[1]
        Write-Host "Version uploaded: $versionId" -ForegroundColor Green
    } else {
        Write-Host "ERROR: Could not extract version ID from upload output" -ForegroundColor Red
        exit 1
    }
    Write-Host ""
    
    Write-Host "[Step 5/5] Deploying version $versionId to production..." -ForegroundColor Cyan
    Invoke-Wrangler versions deploy "${versionId}@100" --yes
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Deployment failed!" -ForegroundColor Red
        exit 1
    }
    Write-Host "Deployment successful!" -ForegroundColor Green
    Write-Host ""
    
    # Purge cache after deployment
    Purge-CloudflareCache
    
    Write-Host ""
    Write-Host "=====================================" -ForegroundColor Magenta
    Write-Host "Deployment complete!" -ForegroundColor Green
    Write-Host "  - Code deployed: Version $versionId" -ForegroundColor Gray
    Write-Host "  - Data sync: Skipped (no new data)" -ForegroundColor Gray
    Write-Host "  - Live at: https://ngestidharma.web.id" -ForegroundColor Cyan
    Write-Host "=====================================" -ForegroundColor Magenta
}

# Cleanup temporary files
Write-Host ""
Write-Host "Cleaning up temporary files..." -ForegroundColor Gray
if (Test-Path migrations/temp-export.sql)
{
    Remove-Item migrations/temp-export.sql -Force
    Write-Host "  - Removed temp-export.sql" -ForegroundColor Gray
}
if (Test-Path migrations/sync-dev-data.sql)
{
    Remove-Item migrations/sync-dev-data.sql -Force
    Write-Host "  - Removed sync-dev-data.sql" -ForegroundColor Gray
}
Write-Host "Cleanup complete!" -ForegroundColor Green
