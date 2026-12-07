#!/bin/sh
# Compose entrypoint for the CATS UI: Vite plus GraphQL codegen.
# Line endings must stay LF.

set -eu

if [ ! -x node_modules/.bin/vite ] || ! cmp -s package-lock.json node_modules/.package-lock.json; then
  echo "Installing npm dependencies"
  npm ci
  cp package-lock.json node_modules/.package-lock.json
fi

codegen_api="${VITE_CODEGEN_API:-http://localhost:4005}"

run_codegen() {
  until node -e "
    fetch(process.argv[1] + '/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: '{__typename}' })
    }).then(() => process.exit(0)).catch(() => process.exit(1))
  " "$codegen_api"; do
    echo "Waiting for GraphQL schema at ${codegen_api}/graphql"
    sleep 2
  done
  exec npm run codegen:watch
}

if [ "${1:-}" = "codegen" ]; then
  run_codegen
fi

exec npx concurrently -n vite,codegen \
  "npx vite --host 0.0.0.0 --port 3000" \
  "sh scripts/docker-dev.sh codegen"
