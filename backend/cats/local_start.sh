#!/bin/sh
# Local compose entrypoint. Line endings must stay LF.

set -eu

# Compose injects env_file only when the container is created. Re-read the
# mounted .env on every start so secret edits apply without recreating it.
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

: "${POSTGRES_HOST:?POSTGRES_HOST is required. Copy backend/cats/.env.example to backend/cats/.env}"
: "${POSTGRES_PORT:?POSTGRES_PORT is required}"
: "${POSTGRES_ADMIN_USERNAME:?POSTGRES_ADMIN_USERNAME is required}"
: "${POSTGRES_ADMIN_PASSWORD:?POSTGRES_ADMIN_PASSWORD is required}"
: "${POSTGRES_DB_USERNAME:?POSTGRES_DB_USERNAME is required}"
: "${POSTGRES_DATABASE:?POSTGRES_DATABASE is required}"
: "${POSTGRES_DB_SCHEMA:?POSTGRES_DB_SCHEMA is required}"

echo "Waiting for Postgres at ${POSTGRES_HOST}:${POSTGRES_PORT}"
until pg_isready -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_ADMIN_USERNAME" >/dev/null 2>&1; do
  sleep 2
done

admin_url="host=${POSTGRES_HOST} port=${POSTGRES_PORT} user=${POSTGRES_ADMIN_USERNAME} password=${POSTGRES_ADMIN_PASSWORD}"
app_url="${admin_url} dbname=${POSTGRES_DATABASE}"

db_exists=$(psql "${admin_url} dbname=postgres" -tAc "SELECT 1 FROM pg_database WHERE datname='${POSTGRES_DATABASE}'" || true)
if [ "$db_exists" != "1" ]; then
  psql "${admin_url} dbname=postgres" -c "CREATE DATABASE \"${POSTGRES_DATABASE}\" OWNER \"${POSTGRES_ADMIN_USERNAME}\";"
fi

psql "$app_url" -c 'CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;'
psql "$app_url" -c 'CREATE EXTENSION IF NOT EXISTS postgis;'

if [ "$POSTGRES_DB_USERNAME" != "$POSTGRES_ADMIN_USERNAME" ]; then
  role_exists=$(psql "$app_url" -tAc "SELECT 1 FROM pg_roles WHERE rolname='${POSTGRES_DB_USERNAME}'" || true)
  if [ "$role_exists" != "1" ]; then
    psql "$app_url" -c "CREATE ROLE \"${POSTGRES_DB_USERNAME}\" WITH LOGIN PASSWORD '${POSTGRES_DB_PASSWORD}';"
  fi
fi

psql "$app_url" -c "CREATE SCHEMA IF NOT EXISTS \"${POSTGRES_DB_SCHEMA}\" AUTHORIZATION \"${POSTGRES_DB_USERNAME}\";"

# Reinstall when the volume is empty or was seeded from an older image.
if [ ! -x node_modules/.bin/nest ] || ! cmp -s package-lock.json node_modules/.package-lock.json; then
  echo "Installing npm dependencies"
  npm ci
  cp package-lock.json node_modules/.package-lock.json
fi

npm run typeorm:run-migrations

app_count=$(psql "$app_url" -tAc "SELECT count(*) FROM ${POSTGRES_DB_SCHEMA}.application")
app_count=$(echo "$app_count" | tr -d '[:space:]')

if [ "${SEED_FIXTURE:-true}" != "false" ] && [ "$app_count" = "0" ]; then
  echo "Loading local fixture"
  psql "$app_url" -v ON_ERROR_STOP=1 -f fixtures/local.sql
else
  echo "Skipping local fixture"
fi

# Before the seeders: they attach permissions and assignment factors to these roles.
if [ "${SEED_FIXTURE:-true}" != "false" ]; then
  psql "$app_url" -v ON_ERROR_STOP=1 -f fixtures/staff_roles.sql
fi

npm run seed:service-types
exec npm run start:dev
