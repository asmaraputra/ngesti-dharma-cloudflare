#!/usr/bin/env bash
# dev-all.sh — Start Wrangler worker + Vite frontend (Linux/Mac mirror of dev-all.ps1).
#
# Day-to-day: `bun run dev` alone is often enough (@cloudflare/vite-plugin).
# Use this script when you want a separate wrangler dev process + vite.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# Resolve wrangler: prefer project binary, then PATH
if [ -x "$ROOT/node_modules/.bin/wrangler" ]; then
  WRANGLER_CMD="$ROOT/node_modules/.bin/wrangler"
elif command -v wrangler >/dev/null 2>&1; then
  WRANGLER_CMD="$(command -v wrangler)"
else
  echo "[dev-all] ERROR: wrangler not found. Run: bun install" >&2
  exit 1
fi

# Kill stale wrangler dev processes from previous runs
if pgrep -f "wrangler dev" >/dev/null 2>&1; then
  echo "[dev-all] Killing stale wrangler processes..."
  pkill -f "wrangler dev" 2>/dev/null || true
  sleep 1
fi

# Free inspector port 9229 if occupied
if command -v ss >/dev/null 2>&1; then
  PIDS="$(ss -lptn "sport = :9229" 2>/dev/null | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | sort -u)"
  if [ -n "${PIDS:-}" ]; then
    echo "[dev-all] Freeing port 9229..."
    # shellcheck disable=SC2086
    kill $PIDS 2>/dev/null || true
    sleep 1
  fi
fi

WORKER_LOG="$(mktemp -t ngesti-wrangler-XXXXXX.log)"
cleanup() {
  if [ -n "${WORKER_PID:-}" ] && kill -0 "$WORKER_PID" 2>/dev/null; then
    echo "[dev-all] Stopping wrangler (PID $WORKER_PID)..."
    kill "$WORKER_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

echo "[dev-all] Starting wrangler worker (log: $WORKER_LOG)..."
"$WRANGLER_CMD" dev -c wrangler.jsonc >"$WORKER_LOG" 2>&1 &
WORKER_PID=$!

echo "[dev-all] Waiting 4 seconds for worker..."
sleep 4

if ! kill -0 "$WORKER_PID" 2>/dev/null; then
  echo "[dev-all] ERROR: wrangler exited early. Last log lines:" >&2
  tail -n 40 "$WORKER_LOG" >&2 || true
  exit 1
fi

echo "[dev-all] Starting Vite frontend..."
bun run dev
