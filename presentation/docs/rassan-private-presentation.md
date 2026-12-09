# Protected Rassan Render presentation

The v1.0.2 Render candidate uses the same signed-in Rassan portal as Pages. Build from `presentation/` with `npm ci`, `npm run typecheck`, and `npm run build:pages`. Start it with `node render/server.mjs`. Render's configured origin must match the app origin. Existing portal paths redirect to the equivalent in-app route on the same host.

The server serves the protected application shell and built assets. Organizational reads, mutations, and membership checks go through authenticated Rassan APIs. Use repository fixtures only in an isolated environment. The health endpoint exposes only a status response.

Use the [migration checkpoint](../../docs/rassan-v1.0.2-migration-checkpoint.md) for the current review status and the [backup and restore runbook](../../docs/rassan-v1.0.2-backup-restore.md) for rehearsal and rollback. Record the actual project, provider configuration, and verification evidence in the operator's restricted deployment runbook.
