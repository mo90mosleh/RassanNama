# RassanNama backup and restore rehearsal

The integration branch uses synthetic local fixtures. A Rassan operator with approved database and provider access owns the production backup and isolated restore. Record the artifact locations and verification results in restricted storage. The public checkpoint needs only the date, verification status, and a reference to the private evidence.

## Before any deployment

1. Record the Rassan project, schema migration head, pre-change Pages and Render revisions, and verified Edge Function versions in the restricted run log. Confirm that the Supabase database backup and restore method is available for this project. Verify its recovery point, retention and access with the project operator.
2. Take the verified pre-change database backup at the deployment boundary. Coordinate any write pause with the operator so the database, browser exports and provider inventories refer to a known point in time. Include the organization and relational records, Auth users and identities, portal memberships, extension and function definitions, grants and policies, and any required legacy schemas. Use the managed backup or an approved PostgreSQL export that can restore all required schemas and roles. Inspect the backup manifest before relying on it.
3. Inventory linked files, training content and Power BI reports separately. Record provider-side version or recovery references, object or report identifiers, and provider permissions. A database restore recovers references only. Preserve protected Edge configuration and SMTP settings through the approved secrets manager and provider procedures.
4. Collect KPI, OKR and relationship exports using the inventory procedure. Record export origin, coverage, known gaps and cryptographic file digests in the restricted manifest. Browser exports are separate from the database backup. Exclude browser sessions and credentials.
5. Capture a preservation manifest inside a consistent database snapshot. For each affected table record its row count, stable primary keys, foreign-key relationships and deterministic row-content digests ordered by primary key. Normalize time zone and serialization in both captures. Verify relationship endpoints, document references, KPI series and targets, and membership-to-Auth identity joins. Keep person, work contact and Auth data and digests restricted.

## Restore rehearsal

1. Restore to an isolated environment with the matching PostgreSQL and Supabase versions. Block SMTP, outbound hooks, integrations and external LLM requests before admitting the backup. Verify the restore targets that isolated environment using its project reference and database identity. Restrict access to the rehearsal operators.
2. Capture the same preservation manifest and compare it with the backup's manifest. Verify the same user IDs and memberships, business identities and relationships, and every unmodified row's content. Record any expected transformations explicitly. Rehearse account compatibility through a verified local or staging login procedure, without changing production credentials.
3. Apply the candidate migration to the restored copy. Reconcile browser exports on stable record IDs and reporting periods. Hold divergent revisions for review and require the same result when a validated input is replayed. Retain all measurement revisions and check-ins. Do not treat the last file read as authoritative. Verify reports and document provider permissions separately with authorized staging access.
4. Rehearse restoring the pre-change state, then compare the manifests again. Record elapsed restoration time, the latest recoverable write, and the disposition of any post-backup writes. The repository command `bash presentation/scripts/rehearse-rassan-restore.sh` proves the base PostgreSQL dump/restore path with synthetic data. Hosted backup and external-provider restoration require their own evidence.

## Rollback sequence for review

1. Stop the rollout before allowing new writes when any preservation or access check fails.
2. Bring Pages, Render and affected functions back to the tested compatible revisions while keeping organizational data protected. If a legacy revision requires anonymous access, use maintenance mode while the operator resolves compatibility.
3. Prefer a tested forward correction for data-preserving changes where possible. For a restore, preserve a restricted copy of post-backup changes and reconcile them before reopening writes. Restore to an isolated target first and verify the manifest and sign-in. Production recovery requires operator approval.
4. After recovery, verify the current administrator, anonymous denial, Viewer access, employee scope, historical records, document and BI access, and data consistency before lifting maintenance mode.
