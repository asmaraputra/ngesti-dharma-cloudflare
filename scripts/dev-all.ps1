# dev-all.ps1 — Start both Vite frontend and Wrangler worker dev servers.
#
# Root cause of EADDRINUSE on port 9229/9230:
#   Bun automatically opens a Node.js inspector WebSocket server on port 9229
#   for every `bun run` invocation. When `dev:all` starts the worker and vite
#   nearly simultaneously, both try to claim 9229 → the second one crashes.
#
# Fix:
#   1. Kill stale wrangler processes from previous runs (orphaned PowerShell
#      windows keep the inspector port occupied).
#   2. Start the worker in a new window.
#   3. Wait a few seconds for the worker to claim its inspector port.
#   4. Start vite — it will get the next available port (9230).

$ErrorActionPreference = 'Continue'

# Kill stale wrangler dev processes from previous runs.
$stale = Get-CimInstance Win32_Process -Filter "CommandLine LIKE '%wrangler dev%'" -ErrorAction SilentlyContinue
if ($stale) {
    Write-Host "[dev-all] Killing stale wrangler processes..." -ForegroundColor Yellow
    foreach ($p in $stale) {
        try {
            Stop-Process -Id $p.ProcessId -Force -ErrorAction Stop
            Write-Host "  Stopped PID $($p.ProcessId)" -ForegroundColor DarkGray
        } catch {
            # Process may have already exited; safe to ignore.
        }
    }
}

# Kill any process occupying inspector port 9229 (stale node/bun/vite).
$portInfo = netstat -ano | Select-String ':9229\s' | Select-String 'LISTENING'
if ($portInfo) {
    Write-Host "[dev-all] Freeing port 9229..." -ForegroundColor Yellow
    $portInfo | ForEach-Object {
        $procId = ($_ -split '\s+')[-1]
        if ($procId -and $procId -ne '0') {
            try {
                Stop-Process -Id $procId -Force -ErrorAction Stop
                Write-Host "  Killed PID $procId on port 9229" -ForegroundColor DarkGray
            } catch {}
        }
    }
    Start-Sleep -Seconds 1
}

# Start worker in a separate PowerShell window.
Write-Host "[dev-all] Starting wrangler worker in a new window..." -ForegroundColor Cyan
# Use the npm-global wrangler.cmd directly to bypass Bun runtime (Wrangler does not support Bun).
$wranglerCmd = "$env:APPDATA\npm\wrangler.cmd"
if (-not (Test-Path $wranglerCmd)) {
    # Fallback: search PATH for wrangler.cmd
    $found = Get-Command wrangler.cmd -ErrorAction SilentlyContinue
    if ($found) { $wranglerCmd = $found.Source } else { $wranglerCmd = $null }
}
if (-not $wranglerCmd) {
    Write-Host "[dev-all] ERROR: wrangler.cmd not found. Run: npm install -g wrangler" -ForegroundColor Red
    exit 1
}
$projectDir = (Get-Item -LiteralPath "$PSScriptRoot\..").FullName
$workerCommand = "Set-Location '$projectDir'; Write-Host '=== Wrangler Worker Dev Server ===' -ForegroundColor Cyan; & '$wranglerCmd' dev -c wrangler.jsonc"
Start-Process powershell -ArgumentList @(
    '-NoExit',
    '-Command',
    $workerCommand
) -WindowStyle Normal

# Give the worker time to claim its inspector port (9229).
Write-Host "[dev-all] Waiting 4 seconds for worker inspector port..." -ForegroundColor DarkGray
Start-Sleep -Seconds 4

# Start Vite frontend dev server in the current terminal.
Write-Host "[dev-all] Starting Vite frontend..." -ForegroundColor Cyan
bun run dev
