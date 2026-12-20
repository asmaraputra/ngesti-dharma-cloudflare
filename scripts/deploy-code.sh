#!/usr/bin/env bash
# Deploy code only (without data sync) - Linux/Mac version
# Usage: bash scripts/deploy-code.sh
# Mirror of scripts/deploy-code.ps1
#
# Non-interactive: CI=true + versions deploy --yes.
# Wrangler still prints a tree-style summary; that is not a real prompt.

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

# Invoke the project-local CLI through Node, bypassing Bun shims and stale globals.
WRANGLER_CLI="./node_modules/wrangler/bin/wrangler.js"
if [ ! -f "$WRANGLER_CLI" ]; then
    echo -e "${RED}ERROR: Project-local Wrangler not found. Run bun install first.${NC}" >&2
    exit 1
fi

invoke_wrangler() {
    node "$WRANGLER_CLI" "$@"
}

# Label this version/deploy for Cloudflare history (avoid "message skipped").
#
# `bun run build` bundles the WORKING TREE, not HEAD. So on a dirty tree the
# shipped code is not what GIT_SHA names, and the Cloudflare label would point
# at a commit that lacks it. Mark that in the tag instead of labelling it as a
# clean commit ("-dirty" follows the `git describe --dirty` convention).
GIT_SHA="$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
GIT_SUBJECT="$(git log -1 --pretty=format:%s 2>/dev/null || echo deploy)"
# --porcelain covers staged, unstaged, and untracked. Any output means the
# bundle will not match GIT_SHA.
if [ -n "$(git status --porcelain 2>/dev/null)" ]; then
    IS_DIRTY=1
    GIT_TAG="${GIT_SHA}-dirty"
else
    IS_DIRTY=0
    GIT_TAG="$GIT_SHA"
fi
# Cloudflare message field is free text; keep it one line and short.
# Tag leads so the dirty marker survives the 100-char clamp.
DEPLOY_MSG="$(printf '%s %s' "$GIT_TAG" "$GIT_SUBJECT" | tr '\n\r' '  ' | cut -c1-100)"

echo ""
echo -e "${MAGENTA}======================================${NC}"
echo -e "${MAGENTA}  Ngesti Dharma - Code Deployment${NC}"
echo -e "${MAGENTA}======================================${NC}"
echo ""
echo -e "${GRAY}Using Wrangler: node ${WRANGLER_CLI}${NC}"
invoke_wrangler --version
echo -e "${GRAY}Deploy message: ${DEPLOY_MSG}${NC}"
if [ "$IS_DIRTY" = "1" ]; then
    echo ""
    echo -e "${YELLOW}WARNING: working tree is not clean.${NC}"
    echo -e "${YELLOW}  The build bundles your working tree, so this deploy ships code that${NC}"
    echo -e "${YELLOW}  commit ${GIT_SHA} does not contain. Version will be tagged '${GIT_TAG}'.${NC}"
    echo -e "${YELLOW}  Commit first if you want Cloudflare history to be traceable.${NC}"
fi
echo ""

# Load .env.local for Cloudflare authentication and optional cache purge.
# Strip CR so Windows-cloned .env.local (CRLF) does not break bash.
if [ -f ".env.local" ]; then
    set -a
    # shellcheck disable=SC1091
    . <(sed 's/\r$//' .env.local)
    set +a
fi

echo -e "${CYAN}[Preflight] Checking Cloudflare credentials...${NC}"
# auth token emits secret-bearing JSON and logs it unless disk logging is disabled.
if ! WRANGLER_WRITE_LOGS=false invoke_wrangler auth token --json > /dev/null; then
    echo -e "${RED}ERROR: Cloudflare credentials unavailable. Deploy stopped before build.${NC}" >&2
    echo "Local: node node_modules/wrangler/bin/wrangler.js login" >&2
    echo "CI: set CLOUDFLARE_API_TOKEN with the required deploy permissions." >&2
    exit 1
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
invoke_wrangler versions upload \
    --env="" \
    --tag "$GIT_TAG" \
    --message "$DEPLOY_MSG" \
    2>&1 | tee "$UPLOAD_LOG"
UPLOAD_EXIT=${PIPESTATUS[0]}
set -o pipefail

if [ "$UPLOAD_EXIT" -ne 0 ]; then
    echo -e "${RED}ERROR: Upload failed!${NC}"
    exit 1
fi

# Extract Worker Version ID from streamed output (format varies slightly by Wrangler version)
VERSION_ID=$(grep -oE '(Worker )?Version ID:[[:space:]]*[a-f0-9-]{36}' "$UPLOAD_LOG" \
    | grep -oE '[a-f0-9-]{36}' \
    | head -n1 || true)
if [ -z "$VERSION_ID" ]; then
    # Fallback: UUID near "Version" lines
    VERSION_ID=$(grep -oE '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}' "$UPLOAD_LOG" \
        | tail -n1 || true)
fi

if [ -z "$VERSION_ID" ]; then
    echo -e "${RED}ERROR: Could not determine version ID${NC}"
    echo -e "${YELLOW}Please deploy manually:${NC}"
    echo -e "${GRAY}  wrangler versions list${NC}"
    echo -e "${GRAY}  wrangler versions deploy [version-id]@100 --yes --message \"...\"${NC}"
    exit 1
fi
echo -e "${GREEN}Version uploaded: ${VERSION_ID}${NC}"
echo ""

echo -e "${CYAN}[Step 3/3] Deploying version ${VERSION_ID} to production (100%, non-interactive)...${NC}"
# Tree UI below is Wrangler decoration; --yes accepts defaults (no real prompts).
if ! invoke_wrangler versions deploy "${VERSION_ID}@100" \
    --yes \
    --message "$DEPLOY_MSG" \
    --env="" \
    2>&1; then
    echo -e "${RED}ERROR: Deployment failed!${NC}"
    echo -e "${YELLOW}The version was uploaded but deployment failed.${NC}"
    echo -e "${YELLOW}Try deploying manually:${NC}"
    echo -e "${GRAY}  wrangler versions deploy ${VERSION_ID}@100 --yes --message \"${DEPLOY_MSG}\"${NC}"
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
echo -e "${CYAN}  Live URL:   https://ngestidharma.web.id${NC}"
if [ "$CACHE_PURGED" = "1" ]; then
    echo -e "${GRAY}  Cache:      Purged successfully${NC}"
else
    echo -e "${GRAY}  Cache:      Not purged (optional)${NC}"
fi
echo -e "${MAGENTA}======================================${NC}"
echo ""
