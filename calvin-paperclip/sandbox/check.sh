#!/bin/sh
# Run only against an isolated Compose project. No user data or API tokens required.
set -eu
cd "$(dirname "$0")/.."
export APP_DATA_DIR="$(mktemp -d)"
export DEVICE_DOMAIN_NAME=test DEVICE_HOSTNAME=test APP_DOMAIN=test APP_HIDDEN_SERVICE=test APP_CALVIN_PAPERCLIP_LOCAL_IPS=test APP_SEED=test
project="umbrelsandboxcheck$$"
compose(){ docker compose -p "$project" -f docker-compose.yml -f "$APP_DATA_DIR/check.yml" "$@"; }
for f in sandbox-*.template; do install -m644 "$f" "$APP_DATA_DIR/${f%.template}"; done
install -m644 sandbox/rpc.mjs "$APP_DATA_DIR/rpc.mjs"
install -m644 sandbox/test.mjs "$APP_DATA_DIR/test.mjs"
chmod 755 "$APP_DATA_DIR"
cat > "$APP_DATA_DIR/check.yml" <<'YAML'
services:
  app_proxy:
    image: busybox
  server:
    networks: !override [relay-backend]
    volumes:
      - ${APP_DATA_DIR}:/tests:ro
YAML
trap 'compose down --timeout 3 --volumes' EXIT
compose up -d runner
compose run --rm --no-deps --entrypoint node server /tests/rpc.mjs /app/packages/plugins/umbrel-sandbox-provider/worker.mjs
compose run --rm --no-deps --entrypoint node server /tests/test.mjs
