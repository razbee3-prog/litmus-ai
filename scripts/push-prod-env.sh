#!/usr/bin/env bash
# Pushes all required env vars to Vercel production for litmus-ai.
# Reads values from .env.local except for AUTH_SECRET and AUTH_URL which
# are generated fresh / set explicitly for production.

set -e
cd "$(dirname "$0")/.."

# shellcheck disable=SC1091
set -a
source .env.local
set +a

# Fresh secret for production (don't reuse dev's)
PROD_AUTH_SECRET=$(openssl rand -base64 32)
PROD_AUTH_URL="https://litmus-ai.vercel.app"

push() {
  local name=$1
  local value=$2
  if [ -z "$value" ]; then
    echo "  ✗ $name is empty, skipping"
    return
  fi
  # Remove if exists (ignore errors), then add. Use printf, not echo, to
  # avoid trailing newlines that break AWS keys / DB connection strings.
  npx vercel env rm "$name" production --yes >/dev/null 2>&1 || true
  printf "%s" "$value" | npx vercel env add "$name" production >/dev/null
  echo "  ✓ $name"
}

echo "Pushing env vars to litmus-ai production..."
push "ANTHROPIC_API_KEY" "$ANTHROPIC_API_KEY"
push "X_BEARER_TOKEN" "$X_BEARER_TOKEN"
push "BLOB_READ_WRITE_TOKEN" "$BLOB_READ_WRITE_TOKEN"
push "AUTH_GOOGLE_ID" "$AUTH_GOOGLE_ID"
push "AUTH_GOOGLE_SECRET" "$AUTH_GOOGLE_SECRET"
push "AUTH_SECRET" "$PROD_AUTH_SECRET"
push "AUTH_URL" "$PROD_AUTH_URL"
push "AUTH_TRUST_HOST" "true"
push "DATABASE_URL" "$DATABASE_URL"

echo ""
echo "Done. Verify with: npx vercel env ls production"
