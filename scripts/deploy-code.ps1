#!/usr/bin/env pwsh
# Deploy code only (without data sync)
# Usage: powershell -ExecutionPolicy Bypass -File scripts/deploy-code.ps1
#
# Non-interactive: CI=true + versions deploy --yes.
# Wrangler still prints a tree-style summary; that is not a real prompt.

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

# Label this version/deploy for Cloudflare history (avoid "message skipped").
#
# `bun run build` bundles the WORKING TREE, not HEAD. So on a dirty tree the
# shipped code is not what $gitSha names, and the Cloudflare label would point
# at a commit that lacks it. Mark that in the tag instead of labelling it as a
# clean commit ("-dirty" follows the `git describe --dirty` convention).
$gitSha = "unknown"
$gitSubject = "deploy"
$isDirty = $false
try {
    $gitSha = (git rev-parse --short HEAD 2>$null).Trim()
    if (-not $gitSha) { $gitSha = "unknown" }
    $gitSubject = (git log -1 --pretty=format:%s 2>$null)
    if (-not $gitSubject) { $gitSubject = "deploy" }
    # --porcelain covers staged, unstaged, and untracked. Any output means the
    # bundle will not match $gitSha.
    $isDirty = [bool](git status --porcelain 2>$null | Where-Object { $_ })
} catch {
    # offline / not a git checkout
}
$gitTag = if ($isDirty) { "$gitSha-dirty" } else { $gitSha }
# Tag leads the message so the dirty marker survives the 100-char clamp.
$deployMsg = ("{0} {1}" -f $gitTag, $gitSubject) -replace '[\r\n]+', ' '
if ($deployMsg.Length -gt 100) {
    $deployMsg = $deployMsg.Substring(0, 100)
}

Write-Host ""
Write-Host "======================================" -ForegroundColor Magenta
Write-Host "  Ngesti Dharma - Code Deployment" -ForegroundColor Magenta
Write-Host "======================================" -ForegroundColor Magenta
Write-Host ""
Write-Host "Using Wrangler: node $script:WranglerCmd" -ForegroundColor Gray
Invoke-Wrangler --version
Write-Host "Deploy message: $deployMsg" -ForegroundColor Gray
if ($isDirty) {
    Write-Host ""
    Write-Host "WARNING: working tree is not clean." -ForegroundColor Yellow
    Write-Host "  The build bundles your working tree, so this deploy ships code that" -ForegroundColor Yellow
    Write-Host "  commit $gitSha does not contain. Version will be tagged '$gitTag'." -ForegroundColor Yellow
    Write-Host "  Commit first if you want Cloudflare history to be traceable." -ForegroundColor Yellow
}
Write-Host ""

# Load environment variables for Cloudflare authentication and optional cache purge.
$envFile = ".env.local"
if (Test-Path $envFile) {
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
        Write-Host "  Purging Cloudflare cache..." -ForegroundColor Gray
        try {
            $headers = @{
                "Authorization" = "Bearer $apiToken"
                "Content-Type" = "application/json"
            }
            $body = '{"purge_everything":true}'
            $uri = "https://api.cloudflare.com/client/v4/zones/$zoneId/purge_cache"
            
            Invoke-RestMethod -Uri $uri -Method POST -Headers $headers -Body $body | Out-Null
            Write-Host "  Cache purged successfully" -ForegroundColor Green
            return $true
        }
        catch {
            Write-Host "  Warning: Cache purge failed - $_" -ForegroundColor Yellow
            return $false
        }
    }
    return $false
}

Write-Host "[Step 1/3] Building application..." -ForegroundColor Cyan
bun run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Build failed!" -ForegroundColor Red
    Write-Host "Please fix build errors and try again." -ForegroundColor Yellow
    exit 1
}
Write-Host "Build successful!" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 2/3] Uploading to Cloudflare..." -ForegroundColor Cyan
# Capture output, warnings go to stderr but we check exit code
# Use --env="" to suppress multiple environments warning (safe, config is correct)
$uploadOutput = Invoke-Wrangler versions upload --env="" --tag $gitTag --message $deployMsg 2>&1 | Out-String
$uploadExitCode = $LASTEXITCODE

if ($uploadExitCode -ne 0) {
    Write-Host "ERROR: Upload failed!" -ForegroundColor Red
    Write-Host $uploadOutput -ForegroundColor Red
    exit 1
}

# Extract version ID from output (format: Worker Version ID: xxx-xxx-xxx)
$versionId = $null
if ($uploadOutput -match "(?:Worker )?Version ID:\s*([a-f0-9\-]{36})") {
    $versionId = $Matches[1]
} elseif ($uploadOutput -match "([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})") {
    # Fallback: last UUID-looking token in upload output
    $versionId = $Matches[1]
}

if (-not $versionId) {
    Write-Host "ERROR: Could not extract version ID from upload output" -ForegroundColor Red
    Write-Host "Output was:" -ForegroundColor Yellow
    Write-Host $uploadOutput -ForegroundColor Gray
    Write-Host ""
    Write-Host "Please deploy manually:" -ForegroundColor Yellow
    Write-Host "  wrangler versions list" -ForegroundColor Gray
    Write-Host "  wrangler versions deploy [version-id]@100 --yes --message `"$deployMsg`"" -ForegroundColor Gray
    exit 1
}
Write-Host "Version uploaded: $versionId" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 3/3] Deploying version $versionId to production (100%, non-interactive)..." -ForegroundColor Cyan
# Tree UI below is Wrangler decoration; --yes accepts defaults (no real prompts).
$deployOutput = Invoke-Wrangler versions deploy "${versionId}@100" --yes --message $deployMsg --env="" 2>&1 | Out-String
$deployExitCode = $LASTEXITCODE

if ($deployExitCode -ne 0) {
    Write-Host "ERROR: Deployment failed!" -ForegroundColor Red
    Write-Host $deployOutput -ForegroundColor Red
    Write-Host ""
    Write-Host "The version was uploaded but deployment failed." -ForegroundColor Yellow
    Write-Host "Try deploying manually:" -ForegroundColor Yellow
    Write-Host "  wrangler versions deploy ${versionId}@100 --yes --message `"$deployMsg`"" -ForegroundColor Gray
    exit 1
}

Write-Host "Deployment successful!" -ForegroundColor Green
Write-Host ""

# Purge cache after successful deployment
$cachePurged = Purge-CloudflareCache
Write-Host ""

# Success summary
Write-Host "======================================" -ForegroundColor Magenta
Write-Host "  Deployment Complete!" -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Magenta
Write-Host "  Version:    $versionId" -ForegroundColor Gray
Write-Host "  Live URL:   https://ngestidharma.web.id" -ForegroundColor Cyan
if ($cachePurged) {
    Write-Host "  Cache:      Purged successfully" -ForegroundColor Gray
} else {
    Write-Host "  Cache:      Not purged (optional)" -ForegroundColor Gray
}
Write-Host "======================================" -ForegroundColor Magenta
Write-Host ""
