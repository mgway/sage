#!/usr/bin/env bash
set -euo pipefail

# Build the static web bundle using CloudFormation outputs from sage-prod, then deploy
# sage-prod-frontend (S3 + CloudFront).
#
# Requires: aws CLI, jq. Default AWS credentials must see the stack (same account/region).
#
# Usage:
#   ./scripts/deploy-static-prod.sh
#   BACKEND_STACK=sage-prod ./scripts/deploy-static-prod.sh
#   SAGE_WEB_ORIGIN=https://sage.silverbottle.net ./scripts/deploy-static-prod.sh
#   ./scripts/deploy-static-prod.sh /path/to/overrides.env

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_STACK="${BACKEND_STACK:-sage-prod}"
SAGE_WEB_ORIGIN="${SAGE_WEB_ORIGIN:-https://sage.silverbottle.net}"
EXTRA_ENV_FILE="${1:-}"

stack_json="$(aws cloudformation describe-stacks --stack-name "$BACKEND_STACK" --output json)"

out_value() {
  local key="$1"
  local v
  v="$(echo "$stack_json" | jq -r --arg k "$key" '.Stacks[0].Outputs[]? | select(.OutputKey == $k) | .OutputValue')"
  if [[ -z "$v" || "$v" == "null" ]]; then
    echo "Missing CloudFormation output \"$key\" on stack \"$BACKEND_STACK\"." >&2
    exit 1
  fi
  echo "$v"
}

HTTP_API_URL="$(out_value HttpApiUrl)"
USER_POOL_ID="$(out_value UserPoolId)"
USER_POOL_WEB_CLIENT_ID="$(out_value UserPoolWebClientId)"
USER_POOL_DOMAIN_BASE_URL="$(out_value UserPoolDomainBaseUrl)"
RESOURCE_SERVER_ID="$(out_value ResourceServerIdentifier)"

USER_POOL_DOMAIN="${USER_POOL_DOMAIN_BASE_URL#https://}"
USER_POOL_DOMAIN="${USER_POOL_DOMAIN#http://}"

export NEXT_PUBLIC_GRAPHQL_URL="${HTTP_API_URL%/}/graphql"
export NEXT_PUBLIC_USER_POOL_ID="$USER_POOL_ID"
export NEXT_PUBLIC_USER_POOL_CLIENT_ID="$USER_POOL_WEB_CLIENT_ID"
export NEXT_PUBLIC_USER_POOL_DOMAIN="$USER_POOL_DOMAIN"
export NEXT_PUBLIC_REDIRECT_SIGN_IN="${SAGE_WEB_ORIGIN%/}/callback"
export NEXT_PUBLIC_REDIRECT_SIGN_OUT="${SAGE_WEB_ORIGIN%/}/"
export NEXT_PUBLIC_OAUTH_SCOPES="openid,email,profile,${RESOURCE_SERVER_ID}/graphql"

GROCERY_EVENTS_HTTP_ENDPOINT="$(echo "$stack_json" | jq -r '.Stacks[0].Outputs[]? | select(.OutputKey == "GroceryEventsHttpEndpoint") | .OutputValue')"
if [[ -n "$GROCERY_EVENTS_HTTP_ENDPOINT" && "$GROCERY_EVENTS_HTTP_ENDPOINT" != "null" ]]; then
  export NEXT_PUBLIC_GROCERY_EVENTS_HTTP_ENDPOINT="$GROCERY_EVENTS_HTTP_ENDPOINT"
fi

if [[ -n "$EXTRA_ENV_FILE" ]]; then
  if [[ ! -f "$EXTRA_ENV_FILE" ]]; then
    echo "Override env file not found: $EXTRA_ENV_FILE" >&2
    exit 1
  fi
  set -a
  # shellcheck source=/dev/null
  source "$EXTRA_ENV_FILE"
  set +a
fi

cd "$REPO_ROOT/web"
npm run build

cd "$REPO_ROOT/infra"
npx cdk deploy sage-prod sage-prod-frontend
