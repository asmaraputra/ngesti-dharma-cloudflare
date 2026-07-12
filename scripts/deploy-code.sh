#!/usr/bin/env bash
# Deploy code only (without data sync) - Linux/Mac version
# Usage: bash scripts/deploy-code.sh
# Mirror of scripts/deploy-code.ps1

set -euo pipefail

export CI=true

# Colors
MAGENTA='\033[1;35m'
CYAN='\033[1;36m'
GREEN='\033[1;32m'
YELLOW='\033[1;33m'
RED='\033[1;31m'
GRAY='\033[0;37m'
NC='\033[0m'

# Resolve wrangler binary
if command -v wrangler >/dev/null 2>&1; then
    WRANGLER_CMD="$(command -v wrangler)"
else
    echo -e "${RED}ERROR: wrangler not found in PATH${NC}" >&2
    echo -e "${YELLOW}Install: npm i -g wrangler  (or: bun add -g wrangler)${NC}" >&2
    exit 1
fi

echo ""
echo -e "${MAGENTA}======================================${NC}"
echo -e "${MAGENTA}  Ngesti Dharma - Code Deployment${NC}"
echo -e "${MAGENTA}======================================${NC}"
echo ""
echo -e "${GRAY}Using Wrangler: ${WRANGLER_CMD}${NC}"
"$WRANGLER_CMD" --version
echo ""

# Load .env.local for cache purge vars (optional).
# Strip CR so Windows-cloned .env.local (CRLF) does not break bash.
if [ -f ".env.local" ]; then
    set -a
    # shellcheck disable=SC1091
    . <(sed 's/\r$//' .env.local)
    set +a
fi

purge_cloudflare_cache() {
    if [ -n "${CF_CACHE_ZONE_ID:-}" ] && [ -n "${CF_CACHE_TOKEN:-}" ]; then
        echo -e "${GRAY}  Purging Cloudflare cache...${NC}"
        local response
        response=$(curl -s -o /dev/null -w "%{http_code}" \
            -X POST "https://api.cloudflare.com/client/v4/zones/${CF_CACHE_ZONE_ID}/purge_cache" \
            -H "Authorization: Bearer ${CF_CACHE_TOKEN}" \
            -H "Content-Type: application/json" \
            --data '{"purge_everything":true}')
        if [ "$response" = "200" ]; then
            echo -e "${GREEN}  Cache purged successfully${NC}"
            return 0
        else
            echo -e "${YELLOW}  Warning: Cache purge failed (HTTP ${response})${NC}"
            return 1
        fi
    fi
    return 1
}

echo -e "${CYAN}[Step 1/3] Building application...${NC}"
if ! bun run build; then
    echo -e "${RED}ERROR: Build failed!${NC}"
    echo -e "${YELLOW}Please fix build errors and try again.${NC}"
    exit 1
fi
echo -e "${GREEN}Build successful!${NC}"
echo ""

echo -e "${CYAN}[Step 2/3] Uploading to Cloudflare...${NC}"
# Stream wrangler output to user (so they see progress) AND tee to a temp file
# for parsing the Worker Version ID afterwards. PIPESTATUS captures wrangler's
# real exit code without being masked by tee.
UPLOAD_LOG="$(mktemp)"
trap 'rm -f "$UPLOAD_LOG"' EXIT

set +o pipefail
"$WRANGLER_CMD" versions upload --env="" 2>&1 | tee "$UPLOAD_LOG"
UPLOAD_EXIT=${PIPESTATUS[0]}
set -o pipefail

if [ "$UPLOAD_EXIT" -ne 0 ]; then
    echo -e "${RED}ERROR: Upload failed!${NC}"
    exit 1
fi

# Extract Worker Version ID from streamed output
VERSION_ID=$(grep -oE '(Worker )?Version ID:[[:space:]]*[a-f0-9-]{36}' "$UPLOAD_LOG" \
    | grep -oE '[a-f0-9-]{36}' \
    | head -n1 || true)

if [ -z "$VERSION_ID" ]; then
    echo -e "${RED}ERROR: Could not determine version ID${NC}"
    echo -e "${YELLOW}Please deploy manually:${NC}"
    echo -e "${GRAY}  wrangler versions list${NC}"
    echo -e "${GRAY}  wrangler versions deploy [version-id]@100 --yes${NC}"
    exit 1
fi
echo -e "${GREEN}Version uploaded: ${VERSION_ID}${NC}"
echo ""

echo -e "${CYAN}[Step 3/3] Deploying version ${VERSION_ID} to production...${NC}"
if ! "$WRANGLER_CMD" versions deploy "${VERSION_ID}@100" --yes --env="" 2>&1; then
    echo -e "${RED}ERROR: Deployment failed!${NC}"
    echo -e "${YELLOW}The version was uploaded but deployment failed.${NC}"
    echo -e "${YELLOW}Try deploying manually:${NC}"
    echo -e "${GRAY}  wrangler versions deploy ${VERSION_ID}@100 --yes${NC}"
    exit 1
fi
echo -e "${GREEN}Deployment successful!${NC}"
echo ""

CACHE_PURGED=0
if purge_cloudflare_cache; then
    CACHE_PURGED=1
fi
echo ""

echo -e "${MAGENTA}======================================${NC}"
echo -e "${GREEN}  Deployment Complete!${NC}"
echo -e "${MAGENTA}======================================${NC}"
echo -e "${GRAY}  Version:    ${VERSION_ID}${NC}"
echo -e "${CYAN}  Live URL:   https://ngesti-dharma.com${NC}"
if [ "$CACHE_PURGED" = "1" ]; then
    echo -e "${GRAY}  Cache:      Purged successfully${NC}"
else
    echo -e "${GRAY}  Cache:      Not purged (optional)${NC}"
fi
echo -e "${MAGENTA}======================================${NC}"
echo ""
