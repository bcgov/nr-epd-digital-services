# Local CATS

Stand up CATS on your laptop, with a small anonymized database, and point it at a local Site Registry.

OpenShift and GitHub setup stay in [SETUP.md](./SETUP.md). This page is the laptop path.

## Happy path

1. Install Docker Desktop. Podman works if `host.docker.internal` resolves to the host. The compose file adds `host-gateway` for that alias.
2. Copy the example env files and fill the secrets from a teammate:

   ```bash
   cp backend/cats/.env.example backend/cats/.env
   cp cats-frontend/.env.sample cats-frontend/.env
   ```

   Required secrets: `KEYCLOAK_SECRET`, `KEYCLOAK_SITE_SERVICE_CLIENT_SECRET`, and `VITE_AUTH_CLIENT_SECRET`. Leave COMS, S3, CHES, and CHEFS keys blank until you need those features.
3. Install dependencies for the editor. The containers keep their own copies and do not fill these folders.

   The frontend installs `@bcgov` packages from GitHub Packages, which asks for a token even for public packages. Export a GitHub token with the `read:packages` scope as `NODE_AUTH_TOKEN` in the shell you use for this step and for `docker compose up` (step 5), which passes it to the UI container. [cats-frontend/README.md](./cats-frontend/README.md#installing-dependencies) explains how to get one. Without it, `npm ci` fails with a 401 from `npm.pkg.github.com`. An existing setup needs it too: the lockfile changed, so the UI container installs again on its next start.

   ```bash
   export NODE_AUTH_TOKEN=<token>
   ```

   ```bash
   npm ci --prefix backend/cats
   npm ci --prefix cats-frontend
   ```

4. Start Site Registry first, from the site-registry repo, with `docker compose up`. CATS calls it at `http://host.docker.internal:4007/graphql`.
5. From this repo:

   ```bash
   docker compose up
   ```

   Postgres comes up on port 5433, the API on 4005, and the UI on 3000. Each container installs its own npm dependencies into a Docker volume on first start. The UI container runs Vite and GraphQL codegen. The API then waits for Postgres, runs migrations, and loads the fixture when `cats.application` is empty. A later `up` does not install or load the fixture again.
6. Open http://localhost:3000 and log in with your existing dev Keycloak user. That user needs the realm role `site-internal-user`.
7. Open application **122**. The site panel shows **Example Industrial Site**, 100 Local Road, Maple Ridge, linked to site id **182**.
8. In Site Registry, open http://localhost:4000/site/details/182 and confirm the same site.
9. In CATS, save the site link. That save calls local Site Registry. The panel should stay on site 182.

`docker compose up database` starts only Postgres. `docker compose up database cats` leaves the UI out.

## Existing database

The fixture loads only when `cats.application` is empty. To keep the Postgres volume you already use, set its Docker volume name in the repo `.env` before the first `up`:

```bash
CATS_PGDATA_VOLUME=<volume name>
```

While the old container still exists, the name is:

```bash
docker inspect database --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}'
```

Without that setting, Compose creates a new empty volume and loads the fixture. `docker compose down -v` deletes whichever volume Compose is using, so do not run it against the volume that holds your real data.

## Reset

`docker compose down -v` deletes the database volume and the dependency volumes. The next `up` installs dependencies, migrates, and loads the fixture again.

The container name is `cats-database`. An older checkout used a container named `database` on port 5433. Stop that container before the first `up` on this branch, or the port is already taken.

## Full data dump

The fixture is one SDS application. For a prod-like copy, a teammate can hand you the data SQL used by `backend/cats/scripts/initialize_database.sh`: `disable_constraints.sql`, `data_migration.sql`, and `enable_constraints.sql`.

1. Set `SEED_FIXTURE=false` in `backend/cats/.env`.
2. `docker compose down -v && docker compose up database cats` and wait until migrations finish.
3. Load the teammate SQL into the database on `localhost:5433` (database `default`, user `postgres`, password `postgres`).

## Fixture

`backend/cats/fixtures/local.sql` is the onboarding data. It is application 122, site 182, an SDS type, a current Pending status, and a scrubbed form submission. Names, street, email, phone, and usernames are placeholders. City Maple Ridge and the ids are kept so the link matches Site Registry.

`backend/cats/fixtures/staff_roles.sql` adds the Caseworker and Statutory Decision Maker roles when they are missing. It runs on every start, before the seeders, unless `SEED_FIXTURE=false`.
