# Workflow Docker rollout

Use one image and one Compose project per agency. Do not copy the source repository for a new agency. Give each project a **different database and scoped MySQL account**, a separate signing secret, a unique loopback port, and a separate persistent upload folder. Do not reuse the Gym database or its uploads.

1. Verify the VPS SSH host key, which Docker network the existing reverse proxy uses, and which loopback port is free.
2. Use the dedicated MySQL service and volume in this Compose project. Keep the database settings and `AIGLOBAL_SESSION_SECRET` in restricted environment files outside Git. After migration, provision the initial owner as shown below. Do not export the local test database to production.
3. Provision the agency's upload directory on the host, under the existing uploads root. The web container user (Node image UID 1000) needs read/write access to that directory only. Configure `WORKFLOW_HOST_UPLOADS`, `WORKFLOW_ENV_FILE`, `WORKFLOW_HTTP_PORT`, `WORKFLOW_DB_ENV_FILE`, `WORKFLOW_IMAGE_VERSION`, `WORKFLOW_PROXY_NETWORK` and a unique `WORKFLOW_PROXY_ALIAS` in the Compose environment.
4. Build, migrate the backed-up **agency database only**, and start the app with a unique project name. Use separate env files for migration and web runtime if using separate MySQL credentials. Verify login, logo upload persistence, payment receipt, and permission checks while the app is still reachable only through the loopback port.
5. Add the subdomain route to the verified proxy without changing Gym, the main website, or email records. Verify HTTPS and login before telling users it is live.

The Docker build file is `Dockerfile.workflow`; the Compose file is `compose.workflow.yml`. Use `docker compose -p workflow-aiglobal --env-file <compose-env-path> -f compose.workflow.yml ...`. Build the web and migration services before first use, then run migration with `--profile tools run --rm migration` and start with `up -d workflow`. The container port is not published publicly.

## First owner (fresh agency database only)

The tools image includes a one-time owner provisioning command. Enter the password without showing it or putting it in command history. This example assumes the approved dedicated database is `workflow_aiglobal` and the owner username is `owner`:

```bash
read -rsp 'New Workflow owner password: ' owner_pass; echo
printf '%s\n' "$owner_pass" | docker compose -p workflow-aiglobal --env-file <compose-env-path> -f compose.workflow.yml --profile tools run --rm -T migration node --import tsx scripts/provision-workflow-owner.ts --create owner workflow_aiglobal
unset owner_pass
```

The script refuses an existing user table with any login and refuses a non-matching database name. Generate a unique 64-character hex session secret for this agency and place it in the protected runtime env file. Use `mysql:3306` as the database hostname inside the project's private network. Caddy routes to the unique proxy alias on port 3000. The MySQL service has no published ports and does not join the proxy network.

New hosted company logos use `company-logos/<hash>.png` inside the bound directory. Existing database-stored logos still load. Payment receipts keep their issue-time logo snapshot. Back up the agency database and uploads together. Do not delete upload files referenced by database backups you still retain.
