#!/usr/bin/env pwsh
# Deploy code only (without data sync)
# Usage: powershell -ExecutionPolicy Bypass -File scripts/deploy-code.ps1

$ErrorActionPreference = "Continue"

Write-Host "`n=== Building application ===" -ForegroundColor Cyan
bun run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "Build failed!" -ForegroundColor Red
    exit 1
}

Write-Host "`n=== Uploading new version ===" -ForegroundColor Cyan
# Capture output, warnings go to stderr but we check exit code
$uploadOutput = & wrangler versions upload 2>&1 | Out-String
$uploadExitCode = $LASTEXITCODE
Write-Host $uploadOutput
if ($uploadExitCode -ne 0) {
    Write-Host "Upload failed!" -ForegroundColor Red
    exit 1
}

# Extract version ID from output (format: Worker Version ID: xxx-xxx-xxx)
if ($uploadOutput -match "Worker Version ID:\s*([a-f0-9\-]+)") {
    $versionId = $Matches[1]
    Write-Host "Version ID: $versionId" -ForegroundColor Green
} else {
    Write-Host "Could not extract version ID from output" -ForegroundColor Yellow
    Write-Host "Please run manually: wrangler versions deploy [version-id]@100 --yes" -ForegroundColor Yellow
    exit 1
}

Write-Host "`n=== Deploying version $versionId ===" -ForegroundColor Cyan
$deployOutput = & wrangler versions deploy "${versionId}@100" --yes 2>&1 | Out-String
$deployExitCode = $LASTEXITCODE
Write-Host $deployOutput
if ($deployExitCode -ne 0) {
    Write-Host "Deploy failed!" -ForegroundColor Red
    exit 1
}

Write-Host "`n=== Deploy completed successfully! ===" -ForegroundColor Green
Write-Host "Visit: https://ngesti-dharma.com" -ForegroundColor Cyan
